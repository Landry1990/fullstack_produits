"""
System Administration ViewSet.
Superadmin-only: Docker health, backup management.
"""
import logging
import os
import threading
import time
import subprocess
from datetime import datetime
from io import StringIO
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from ..audit_helpers import log_audit
from ..models import AuditLog

logger = logging.getLogger(__name__)


# Racines autorisées pour l'explorateur de chemins de sauvegarde
_ALLOWED_BROWSE_ROOTS = ('/', '/mnt', '/media', '/opt', '/backups', '/opt/zenith-pharma')


def _is_path_allowed(target: Path) -> bool:
    """Vérifie que le chemin demandé est sous une racine autorisée."""
    try:
        resolved = target.resolve()
    except (OSError, RuntimeError):
        return False
    for root in _ALLOWED_BROWSE_ROOTS:
        root_path = Path(root).resolve()
        if resolved == root_path:
            return True
        # '/' n'est autorisée que comme point de départ de navigation —
        # ses enfants doivent être couverts par une autre racine explicite.
        if root != '/' and root_path in resolved.parents:
            return True
    return False


def _get_backup_dir() -> Path:
    return Path(settings.BASE_DIR).parent / 'backups'


def _get_backup_script() -> Path:
    return Path(settings.BASE_DIR).parent / 'backup-db.sh'


def _run_nsenter_on_host(app_dir, inner_command, timeout=90):
    """Exécute une commande dans les namespaces de l'hôte (nsenter dans PID 1).

    Réutilise l'image du conteneur backend — util-linux/nsenter y est déjà
    présent : aucun pull ni apk, fonctionne hors-ligne et instantanément.
    Fallback sur alpine + apk si l'image du backend est introuvable.
    """
    img = subprocess.run(
        ['docker', 'inspect', '--format', '{{.Config.Image}}',
         settings.DOCKER_BACKEND_CONTAINER],
        capture_output=True, text=True, timeout=10,
    ).stdout.strip()
    if img:
        cmd = [
            'docker', 'run', '--rm', '--privileged', '--pid=host',
            '--entrypoint', '/bin/sh',
            '-v', f'{app_dir}:{app_dir}',
            img, '-c', inner_command,
        ]
    else:
        cmd = [
            'docker', 'run', '--rm', '--privileged', '--pid=host',
            '-v', f'{app_dir}:{app_dir}',
            'alpine:latest', 'sh', '-c',
            f'apk add --no-cache util-linux bash >/dev/null 2>&1; {inner_command}',
        ]
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


class SystemAdminViewSet(ViewSet):
    """
    Superadmin-only: Docker health check + backup management.
    """
    permission_classes = [IsAdminUser]

    @action(detail=False, methods=['get'])
    def status(self, request):
        """Retourne l'état des conteneurs Docker et du dernier backup."""
        containers = [settings.DOCKER_DB_CONTAINER, settings.DOCKER_BACKEND_CONTAINER]
        docker_status = []

        for name in containers:
            try:
                result = subprocess.run(
                    ['docker', 'inspect', '--format',
                     '{{.State.Running}}|{{.HostConfig.RestartPolicy.Name}}|{{.State.StartedAt}}',
                     name],
                    capture_output=True, text=True, timeout=5
                )
                if result.returncode == 0:
                    parts = result.stdout.strip().split('|')
                    running = parts[0] == 'true' if len(parts) > 0 else False
                    restart_policy = parts[1] if len(parts) > 1 else 'unknown'
                    started_at = parts[2][:19].replace('T', ' ') if len(parts) > 2 else None
                    docker_status.append({
                        'name': name,
                        'running': running,
                        'restart_policy': restart_policy,
                        'started_at': started_at,
                        'auto_restart': restart_policy in ('always', 'unless-stopped'),
                    })
                else:
                    docker_status.append({
                        'name': name,
                        'running': False,
                        'restart_policy': 'unknown',
                        'started_at': None,
                        'auto_restart': False,
                        'error': result.stderr.strip(),
                    })
            except Exception as e:
                docker_status.append({
                    'name': name,
                    'running': False,
                    'restart_policy': 'unknown',
                    'started_at': None,
                    'auto_restart': False,
                    'error': str(e),
                })

        # Infos du dernier backup
        backup_dir = _get_backup_dir()
        last_backup = None
        backup_count = 0

        if backup_dir.exists():
            backups = sorted(backup_dir.glob('backup-*.sql'), key=lambda f: f.stat().st_mtime, reverse=True)
            backup_count = len(backups)
            if backups:
                latest = backups[0]
                stat = latest.stat()
                age_hours = (datetime.now().timestamp() - stat.st_mtime) / 3600
                checksum_file = latest.with_suffix('.sql.md5')
                last_backup = {
                    'filename': latest.name,
                    'size_mb': round(stat.st_size / (1024 * 1024), 2),
                    'age_hours': round(age_hours, 1),
                    'has_checksum': checksum_file.exists(),
                    'status': 'ok' if age_hours < 2 else ('warning' if age_hours < 24 else 'critical'),
                }

        return Response({
            'docker': docker_status,
            'backup': {
                'last': last_backup,
                'count': backup_count,
                'directory': str(backup_dir),
            }
        })

    @action(detail=False, methods=['get'])
    def backups(self, request):
        """Liste tous les fichiers de backup disponibles."""
        backup_dir = _get_backup_dir()
        if not backup_dir.exists():
            return Response({'backups': [], 'total': 0})

        backups = sorted(backup_dir.glob('backup-*.sql'), key=lambda f: f.stat().st_mtime, reverse=True)
        result = []
        for f in backups:
            stat = f.stat()
            checksum_file = f.with_suffix('.sql.md5')
            checksum = None
            if checksum_file.exists():
                try:
                    checksum = checksum_file.read_text().strip().split()[0]
                except Exception:
                    pass
            result.append({
                'filename': f.name,
                'size_mb': round(stat.st_size / (1024 * 1024), 2),
                'created_at': datetime.fromtimestamp(stat.st_mtime).strftime('%Y-%m-%d %H:%M:%S'),
                'has_checksum': checksum_file.exists(),
                'checksum': checksum,
                'age_hours': round((datetime.now().timestamp() - stat.st_mtime) / 3600, 1),
            })

        return Response({'backups': result, 'total': len(result)})

    @action(detail=False, methods=['post'])
    def run_backup(self, request):
        """Lance un backup manuel immédiat via la commande Django backup_database."""
        from io import StringIO

        from django.core.management import call_command

        out = StringIO()
        err = StringIO()

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.OTHER,
                model_name='SystemAdmin',
                object_id=0,
                description="Backup manuel de la base de données lancé",
                request=request,
            )
            from django.core.management.base import CommandError
            try:
                call_command('backup_database', stdout=out, stderr=err)
            except CommandError as e:
                # La commande lève CommandError sur tout échec (pg_dump absent,
                # dump raté/vide, destination configurée injoignable).
                output = out.getvalue()
                return Response({
                    'success': False,
                    'output': output[-2000:],
                    'error': str(e),
                    'message': 'Erreur: pg_dump introuvable' if 'pg_dump' in output else 'Erreur lors du backup',
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            output = out.getvalue()
            error_output = err.getvalue()

            if error_output.strip() or 'Backup created' not in output:
                return Response({
                    'success': False,
                    'output': output[-2000:],
                    'error': (error_output or output or 'Aucune sauvegarde confirmée.')[-500:],
                    'message': 'Erreur lors du backup',
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            return Response({
                'success': True,
                'output': output[-2000:],
                'error': '',
                'message': 'Backup effectué avec succès',
            }, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({
                'success': False,
                'output': out.getvalue()[-2000:],
                'error': str(e),
                'message': 'Erreur lors du backup',
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'])
    def fix_restart_policy(self, request):
        """Applique unless-stopped sur les conteneurs Docker."""
        containers = [settings.DOCKER_DB_CONTAINER, settings.DOCKER_BACKEND_CONTAINER]
        results = []

        for name in containers:
            try:
                result = subprocess.run(
                    ['docker', 'update', '--restart=unless-stopped', name],
                    capture_output=True, text=True, timeout=10
                )
                results.append({
                    'container': name,
                    'success': result.returncode == 0,
                    'error': result.stderr.strip() if result.returncode != 0 else None,
                })
            except Exception as e:
                results.append({'container': name, 'success': False, 'error': str(e)})

        all_ok = all(r['success'] for r in results)
        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='SystemAdmin',
            object_id=0,
            description=f"Politique de redémarrage Docker 'unless-stopped' appliquée ({sum(1 for r in results if r['success'])}/{len(results)} conteneurs)",
            details={'results': results},
            request=request,
        )
        return Response({
            'results': results,
            'message': 'Politique de redémarrage appliquée' if all_ok else 'Erreurs partielles',
        }, status=status.HTTP_200_OK if all_ok else status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'])
    def restore(self, request):
        """Restaure la base de données depuis un backup existant ou un fichier uploadé."""
        import tempfile
        from io import StringIO

        from django.core.management import call_command

        # Récupérer le fichier soit par nom, soit par upload
        uploaded_file = request.FILES.get('file')
        filename = request.data.get('filename')

        backup_path = None
        temp_path = None

        try:
            if uploaded_file:
                # Sauvegarder le fichier uploadé temporairement
                suffix = '.sql.gz' if uploaded_file.name.endswith('.gz') else '.sql'
                with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                    for chunk in uploaded_file.chunks():
                        tmp.write(chunk)
                    temp_path = tmp.name
                backup_path = temp_path
            elif filename:
                backup_dir = _get_backup_dir()
                # Anti-traversée : le nom doit être un simple nom de fichier
                # situé directement dans le dossier de backups.
                if Path(filename).name != filename:
                    return Response(
                        {'detail': 'Nom de fichier invalide'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                backup_path = backup_dir / filename
                try:
                    if backup_path.resolve().parent != backup_dir.resolve():
                        return Response(
                            {'detail': 'Nom de fichier invalide'},
                            status=status.HTTP_400_BAD_REQUEST
                        )
                except (OSError, RuntimeError):
                    return Response(
                        {'detail': 'Nom de fichier invalide'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                if not backup_path.exists():
                    return Response(
                        {'detail': f'Fichier introuvable: {filename}'},
                        status=status.HTTP_404_NOT_FOUND
                    )
            else:
                return Response(
                    {'detail': 'Fournissez un fichier (file) ou un nom de backup (filename)'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Tracé AVANT la restauration : l'opération écrase toute la base et
            # peut interrompre la requête elle-même — la tentative doit rester visible.
            log_audit(
                user=request.user,
                action=AuditLog.Action.OTHER,
                model_name='SystemAdmin',
                object_id=0,
                description=f"Restauration de la base de données depuis « {filename or (uploaded_file.name if uploaded_file else '?')} »",
                details={
                    'filename': filename,
                    'uploaded': bool(uploaded_file),
                },
                request=request,
            )

            # Capturer la sortie de la commande
            out = StringIO()
            err = StringIO()

            call_command(
                'restore_database',
                str(backup_path),
                '--no-confirm',
                stdout=out,
                stderr=err
            )

            output = out.getvalue()
            errors = err.getvalue()

            success = 'successfully' in output.lower() or 'restored successfully' in output.lower()

            return Response({
                'success': success,
                'output': output,
                'error': errors,
                'message': 'Restauration terminée' if success else 'Erreur pendant la restauration',
            }, status=status.HTTP_200_OK if success else status.HTTP_500_INTERNAL_SERVER_ERROR)

        except Exception as e:
            return Response(
                {'detail': f'Erreur: {e!s}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        finally:
            if temp_path and os.path.exists(temp_path):
                os.unlink(temp_path)

    @action(detail=False, methods=['get'])
    def wal_status(self, request):
        """Retourne le statut de l'archivage WAL (PITR)."""
        wal_dir = Path('/wal_archive')
        if not wal_dir.exists():
            wal_dir = Path(settings.BASE_DIR).parent / 'wal_archive'

        wal_files = []
        wal_count = 0
        wal_size_mb = 0
        oldest_wal = None
        newest_wal = None

        if wal_dir.exists():
            wal_files = sorted(wal_dir.glob('*'), key=lambda f: f.stat().st_mtime)
            wal_count = len(wal_files)
            wal_size_mb = round(sum(f.stat().st_size for f in wal_files) / (1024 * 1024), 2)
            if wal_files:
                oldest_wal = datetime.fromtimestamp(wal_files[0].stat().st_mtime).strftime('%Y-%m-%d %H:%M:%S')
                newest_wal = datetime.fromtimestamp(wal_files[-1].stat().st_mtime).strftime('%Y-%m-%d %H:%M:%S')

        # Vérifier si l'archivage est actif via SQL
        archive_active = False
        try:
            from django.db import connection
            with connection.cursor() as cursor:
                cursor.execute("SHOW archive_mode;")
                row = cursor.fetchone()
                archive_active = row and row[0] == 'on'
        except Exception:
            pass

        # Lister les base backups disponibles
        base_dir = _get_backup_dir() / 'base'
        base_backups = []
        if base_dir.exists():
            for d in sorted(base_dir.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
                if d.is_dir() and d.name.startswith('base-'):
                    # Calculer la taille réelle du dossier (récursif)
                    total_size = sum(f.stat().st_size for f in d.rglob('*') if f.is_file())
                    base_backups.append({
                        'name': d.name,
                        'size_mb': round(total_size / (1024 * 1024), 2),
                        'created_at': datetime.fromtimestamp(d.stat().st_mtime).strftime('%Y-%m-%d %H:%M:%S'),
                    })

        return Response({
            'archive_active': archive_active,
            'wal_count': wal_count,
            'wal_size_mb': wal_size_mb,
            'oldest_wal': oldest_wal,
            'newest_wal': newest_wal,
            'wal_directory': str(wal_dir),
            'base_backups': base_backups[:10],
            'base_backups_count': len(base_backups),
        })

    @action(detail=False, methods=['post'])
    def base_backup(self, request):
        """Lance un pg_basebackup pour créer un backup de base compatible WAL."""
        from io import StringIO

        from django.core.management import call_command

        out = StringIO()
        err = StringIO()

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.OTHER,
                model_name='SystemAdmin',
                object_id=0,
                description="Base backup PostgreSQL (pg_basebackup) lancé",
                request=request,
            )
            call_command('base_backup', stdout=out, stderr=err)
            output = out.getvalue()
            errors = err.getvalue()
            success = '[OK]' in output

            return Response({
                'success': success,
                'output': output[-3000:],
                'error': errors if not success else '',
                'message': 'Base backup créé avec succès' if success else 'Erreur lors du base backup',
            }, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({
                'success': False,
                'output': out.getvalue()[-3000:],
                'error': str(e),
                'message': 'Erreur lors du base backup',
            }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def pitr_restore(self, request):
        """Restauration PITR: base backup + replay WAL jusqu'au timestamp."""
        from io import StringIO

        from django.core.management import call_command

        base_backup_dir = request.data.get('base_backup_dir', '')
        target_time = request.data.get('target_time', '')

        if not base_backup_dir:
            # Utiliser le plus récent base backup
            base_dir = _get_backup_dir() / 'base'
            if base_dir.exists():
                bases = sorted(base_dir.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True)
                for b in bases:
                    if b.is_dir() and b.name.startswith('base-'):
                        base_backup_dir = str(b)
                        break
            if not base_backup_dir:
                return Response(
                    {'detail': 'Aucun base backup trouvé. Lancez d\'abord un base backup.'},
                    status=status.HTTP_404_NOT_FOUND
                )

        out = StringIO()
        err = StringIO()

        try:
            # Tracé AVANT la restauration PITR (réécriture complète de la base).
            target_info = f" jusqu'à {target_time}" if target_time else ''
            log_audit(
                user=request.user,
                action=AuditLog.Action.OTHER,
                model_name='SystemAdmin',
                object_id=0,
                description=f"Restauration PITR de la base — base backup « {base_backup_dir} »{target_info}",
                details={'base_backup_dir': base_backup_dir, 'target_time': target_time},
                request=request,
            )
            cmd_args = [base_backup_dir]
            if target_time:
                cmd_args.append(f'--target-time={target_time}')
            cmd_args.append('--no-confirm')

            call_command(
                'pitr_restore',
                *cmd_args,
                stdout=out,
                stderr=err
            )
            output = out.getvalue()
            errors = err.getvalue()
            success = 'TERMINÉE' in output

            return Response({
                'success': success,
                'output': output,
                'error': errors if not success else '',
                'message': 'Restauration PITR terminée' if success else 'Erreur lors de la restauration PITR',
            }, status=status.HTTP_200_OK if success else status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response(
                {'detail': f'Erreur: {e!s}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['post'])
    def check_update(self, request):
        """Vérifie si une mise à jour est disponible sur GitHub."""
        import subprocess as sp
        import urllib.request
        import json

        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        repo = os.environ.get('GITHUB_REPO', 'Landry1990/fullstack_produits').strip('/')

        # Le repo appartient à l'utilisateur hôte alors qu'on tourne en root
        # dans le conteneur — sans ça git refuse ("dubious ownership").
        try:
            sp.run(['git', 'config', '--global', '--add', 'safe.directory', app_dir],
                   capture_output=True, timeout=10)
        except Exception:
            pass

        def _get_local_commit():
            # Essayer git d'abord
            try:
                proc = sp.run(['git', 'rev-parse', 'HEAD'],
                              capture_output=True, text=True, timeout=10, cwd=app_dir)
                if proc.returncode == 0 and proc.stdout.strip():
                    return proc.stdout.strip()
            except Exception:
                pass
            # Fallback : lire .git/HEAD
            head_file = os.path.join(app_dir, '.git', 'HEAD')
            ref_file = os.path.join(app_dir, '.git', 'refs', 'heads', 'main')
            if os.path.exists(ref_file):
                with open(ref_file, 'r') as f:
                    return f.read().strip()
            if os.path.exists(head_file):
                with open(head_file, 'r') as f:
                    ref = f.read().strip()
                    if ref.startswith('ref:'):
                        ref_path = ref.split()[-1]
                        full_ref = os.path.join(app_dir, '.git', ref_path)
                        if os.path.exists(full_ref):
                            with open(full_ref, 'r') as f2:
                                return f2.read().strip()
            return 'unknown'

        def _get_remote_commit():
            # Essayer git fetch + rev-parse
            try:
                sp.run(['git', 'fetch', 'origin', 'main', '--quiet'],
                       capture_output=True, timeout=30, cwd=app_dir)
                proc = sp.run(['git', 'rev-parse', 'origin/main'],
                              capture_output=True, text=True, timeout=10, cwd=app_dir)
                if proc.returncode == 0 and proc.stdout.strip():
                    return proc.stdout.strip()
            except Exception:
                pass
            # Fallback API GitHub publique
            try:
                url = f'https://api.github.com/repos/{repo}/commits/main'
                req = urllib.request.Request(url, headers={'Accept': 'application/vnd.github+json'})
                with urllib.request.urlopen(req, timeout=15) as resp:
                    data = json.loads(resp.read().decode('utf-8'))
                    return data.get('sha', '')
            except Exception:
                return ''

        local_commit = _get_local_commit()
        remote_commit = _get_remote_commit()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='SystemAdmin',
            object_id=0,
            description="Vérification des mises à jour disponibles",
            details={
                'local_commit': local_commit[:8] if local_commit else None,
                'remote_commit': remote_commit[:8] if remote_commit else None,
                'update_available': bool(remote_commit) and local_commit != remote_commit,
            },
            request=request,
        )

        if not remote_commit:
            return Response({
                'update_available': False,
                'current_version': local_commit[:8] if len(local_commit) >= 8 else local_commit,
                'error': 'Impossible de contacter GitHub',
                'message': 'Impossible de vérifier les mises à jour',
            }, status=status.HTTP_200_OK)

        if local_commit == remote_commit:
            return Response({
                'update_available': False,
                'current_version': local_commit[:8] if len(local_commit) >= 8 else local_commit,
                'message': 'Système déjà à jour',
            })

        # Récupérer les messages de commits entre la version locale et distante
        changelog_lines = []
        try:
            proc = sp.run(
                ['git', 'log', f'{local_commit}..{remote_commit}', '--oneline', '--no-decorate'],
                capture_output=True, text=True, timeout=15, cwd=app_dir
            )
            if proc.returncode == 0 and proc.stdout.strip():
                changelog_lines = [
                    line.strip() for line in proc.stdout.strip().split('\n')
                    if line.strip()
                ]
        except Exception:
            pass

        # Lire aussi le CHANGELOG.md (dernière section)
        changelog_md = ''
        try:
            cl_path = Path(app_dir) / 'CHANGELOG.md'
            if not cl_path.exists():
                cl_path = Path(settings.BASE_DIR).parent / 'CHANGELOG.md'
            if cl_path.exists():
                text = cl_path.read_text(encoding='utf-8')
                sections = text.split('\n## ')
                for section in sections[1:4]:
                    section = section.strip()
                    if section:
                        changelog_md += '## ' + section + '\n\n'
        except Exception:
            pass

        return Response({
            'update_available': True,
            'current_version': local_commit[:8] if len(local_commit) >= 8 else local_commit,
            'latest_version': remote_commit[:8] if len(remote_commit) >= 8 else remote_commit,
            'message': 'Une mise à jour est disponible',
            'changelog': changelog_lines[:20],
            'changelog_md': changelog_md.strip(),
        })

    @action(detail=False, methods=['post'])
    def run_update(self, request):
        """Lance le script update-app.sh pour mettre à jour le système (hot deploy).

        Contrairement à nightly-update.sh qui fait un full rebuild Docker,
        update-app.sh copie directement le code dans les conteneurs existants.
        L'app reste accessible pendant la mise à jour (seul le backend redémarre
        brièvement, le frontend nginx ne redémarre jamais).
        """
        import threading
        import subprocess as sp

        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        # Préférer update-app.sh (hot deploy rapide ~30s)
        # Fallback sur nightly-update.sh si update-app.sh n'existe pas
        script_path = os.path.join(app_dir, 'update-app.sh')
        if not os.path.exists(script_path):
            script_path = os.path.join(app_dir, 'nightly-update.sh')

        if not os.path.exists(script_path):
            return Response({
                'success': False,
                'message': 'Script de mise à jour introuvable',
            }, status=status.HTTP_404_NOT_FOUND)

        # Vérifier la connexion internet (curl plus fiable que ping)
        try:
            result = sp.run(
                ['curl', '-fsSL', '--connect-timeout', '10', '-o', '/dev/null', 'https://github.com'],
                capture_output=True, timeout=15,
            )
            if result.returncode != 0:
                raise Exception(f'curl returned {result.returncode}')
        except Exception:
            return Response({
                'success': False,
                'message': 'Pas de connexion Internet — mise à jour impossible',
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # Écrire le statut de démarrage
        status_file = os.path.join(app_dir, 'update_status.json')
        import json
        with open(status_file, 'w') as f:
            json.dump({'status': 'running', 'started_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'step': 'Démarrage...'}, f)

        # Lancer le script en arrière-plan
        # update-app.sh écrit lui-même le statut "done" AVANT le docker restart,
        # donc même si le thread est tué par le restart, le statut est déjà écrit.
        def _run_update():
            try:
                os.chmod(script_path, 0o755)
            except Exception:
                pass
            result = sp.run(
                ['bash', script_path],
                capture_output=True,
                timeout=900,  # 15 min max (hot deploy ~30s, mais rebuild possible si requirements.txt change)
                cwd=app_dir,
            )
            # Si le script a écrit "done" lui-même, ne pas écraser le statut.
            # Sinon, écrire le statut final basé sur le code de retour.
            # NB : code 2 = pas de connexion Internet (skip volontaire)
            try:
                existing = {}
                if os.path.exists(status_file):
                    with open(status_file, 'r') as f:
                        existing = json.load(f)
                if existing.get('status') == 'done':
                    return  # Le script a déjà écrit le succès
                if result.returncode == 0:
                    status_data = {'status': 'done', 'started_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'finished_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'step': 'Mise à jour terminée avec succès'}
                elif result.returncode == 2:
                    status_data = {'status': 'failed', 'started_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'finished_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'step': 'Pas de connexion Internet détectée — mise à jour non effectuée'}
                else:
                    stderr_tail = result.stderr.decode()[-500:] if result.stderr else ''
                    status_data = {'status': 'failed', 'started_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'finished_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'step': 'Échec de la mise à jour', 'error': stderr_tail}
                with open(status_file, 'w') as f:
                    json.dump(status_data, f)
            except Exception:
                pass

        thread = threading.Thread(target=_run_update, daemon=True)
        thread.start()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='SystemAdmin',
            object_id=0,
            description=f"Mise à jour de l'application lancée (script {os.path.basename(script_path)})",
            details={'script': script_path},
            request=request,
        )

        return Response({
            'success': True,
            'message': 'Mise à jour lancée — l\'application reste accessible pendant la mise à jour',
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'])
    def update_status(self, request):
        """Retourne le statut de la mise à jour en cours."""
        import json
        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        status_file = os.path.join(app_dir, 'update_status.json')
        if not os.path.exists(status_file):
            return Response({'status': 'idle'})
        try:
            with open(status_file, 'r') as f:
                data = json.load(f)
            # Si running depuis plus de 16 min, considérer comme terminé
            # (hot deploy ~30s, mais rebuild Docker possible si requirements.txt change)
            if data.get('status') == 'running':
                started = time.mktime(time.strptime(data.get('started_at', ''), '%Y-%m-%d %H:%M:%S'))
                if time.time() - started > 960:
                    data['status'] = 'done'
                    data['step'] = 'Mise à jour terminée (timeout)'
            return Response(data)
        except Exception:
            return Response({'status': 'idle'})

    @action(detail=False, methods=['get'])
    def update_schedule(self, request):
        """Retourne l'heure de mise à jour automatique configurée."""
        import re
        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        conf_file = os.path.join(app_dir, 'update-time.conf')

        # Lire la préférence
        update_time = '02:00'
        auto_update_enabled = True

        if os.path.exists(conf_file):
            try:
                with open(conf_file, 'r') as f:
                    content = f.read().strip()
                if content.startswith('DISABLED'):
                    auto_update_enabled = False
                elif re.match(r'^([01][0-9]|2[0-3]):[0-5][0-9]$', content):
                    update_time = content
            except Exception:
                pass

        # Lire l'heure actuelle du timer systemd
        timer_file = '/etc/systemd/system/zenith-nightly-update.timer'
        if os.path.exists(timer_file):
            try:
                with open(timer_file, 'r') as f:
                    for line in f:
                        if 'OnCalendar' in line:
                            match = re.search(r'(\d{2}:\d{2}):\d{2}', line)
                            if match:
                                update_time = match.group(1)
            except Exception:
                pass

        return Response({
            'update_time': update_time,
            'auto_update_enabled': auto_update_enabled,
        })

    @action(detail=False, methods=['post'])
    def set_update_schedule(self, request):
        """Modifie l'heure de mise à jour automatique."""
        update_time = request.data.get('update_time', '02:00')
        auto_update_enabled = request.data.get('auto_update_enabled', True)
        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        conf_file = os.path.join(app_dir, 'update-time.conf')
        script_path = os.path.join(app_dir, 'set-update-time.sh')

        if not auto_update_enabled:
            # Désactiver la mise à jour automatique en exécutant systemctl sur l'hôte via nsenter
            try:
                with open(conf_file, 'w') as f:
                    f.write('DISABLED')
                result = _run_nsenter_on_host(
                    app_dir,
                    'nsenter -t 1 -m -u -n -i '
                    'sh -c "'
                    'systemctl stop zenith-nightly-update.timer 2>/dev/null; '
                    'systemctl disable zenith-nightly-update.timer 2>/dev/null; '
                    '(crontab -l 2>/dev/null | grep -v \\\"# zenith-nightly-update\\\" || true) | crontab - 2>/dev/null; '
                    'true"',
                    timeout=60,
                )
                if result.returncode == 0:
                    log_audit(
                        user=request.user,
                        action=AuditLog.Action.OTHER,
                        model_name='SystemAdmin',
                        object_id=0,
                        description="Mise à jour automatique désactivée (timer systemd/cron hôte arrêté)",
                        request=request,
                    )
                    return Response({
                        'success': True,
                        'message': 'Mise à jour automatique désactivée. Vous devrez lancer les mises à jour manuellement.',
                    })
                else:
                    return Response({
                        'success': False,
                        'message': result.stderr.strip() or 'Erreur lors de la désactivation',
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            except Exception as e:
                return Response({
                    'success': False,
                    'message': f'Erreur: {e!s}',
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Valider le format HH:MM
        import re
        if not re.match(r'^([01][0-9]|2[0-3]):[0-5][0-9]$', update_time):
            return Response({
                'success': False,
                'message': 'Format invalide. Utilisez HH:MM (ex: 02:00, 03:30)',
            }, status=status.HTTP_400_BAD_REQUEST)

        if not os.path.exists(script_path):
            return Response({
                'success': False,
                'message': 'Script set-update-time.sh introuvable',
            }, status=status.HTTP_404_NOT_FOUND)

        try:
            # Écrire la préférence
            with open(conf_file, 'w') as f:
                f.write(update_time)

            # Exécuter set-update-time.sh sur l'hôte (via nsenter) pour pouvoir utiliser
            # systemctl / crontab du système hôte. Le conteneur backend n'a pas systemd.
            # On lance un conteneur privilégié avec --pid=host, puis nsenter dans le PID 1
            # pour avoir accès aux namespaces (montage, UTS, network, IPC) de l'hôte.
            result = _run_nsenter_on_host(
                app_dir,
                f'nsenter -t 1 -m -u -n -i /bin/bash {script_path} {update_time}',
            )

            if result.returncode == 0:
                log_audit(
                    user=request.user,
                    action=AuditLog.Action.OTHER,
                    model_name='SystemAdmin',
                    object_id=0,
                    description=f"Planification de la mise à jour automatique fixée à {update_time}",
                    details={'update_time': update_time},
                    request=request,
                )
                return Response({
                    'success': True,
                    'update_time': update_time,
                    'message': f'Mise à jour automatique configurée à {update_time}',
                })
            else:
                return Response({
                    'success': False,
                    'message': result.stderr.strip() or 'Erreur lors de la configuration',
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'message': f'Erreur: {e!s}',
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['get'])
    def browse(self, request):
        """Explore un répertoire du serveur pour choisir un chemin de sauvegarde.

        Restreint aux racines autorisées (/mnt, /media, /opt, /backups).
        """
        path = request.query_params.get('path', '/')
        target = Path(path)

        if not _is_path_allowed(target):
            return Response(
                {'detail': f'Chemin non autorisé: {path}'},
                status=status.HTTP_403_FORBIDDEN
            )

        if not target.exists():
            return Response(
                {'detail': f'Chemin introuvable: {path}'},
                status=status.HTTP_404_NOT_FOUND
            )

        if not target.is_dir():
            return Response(
                {'detail': f'Ce chemin n\'est pas un répertoire: {path}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            entries = []
            for child in sorted(target.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
                try:
                    if child.is_dir():
                        entries.append({
                            'name': child.name,
                            'path': str(child),
                            'type': 'directory',
                        })
                    else:
                        entries.append({
                            'name': child.name,
                            'path': str(child),
                            'type': 'file',
                            'size_mb': round(child.stat().st_size / (1024 * 1024), 2),
                        })
                except (OSError, PermissionError):
                    continue

            parent = str(target.parent) if str(target) != '/' else None
            return Response({
                'path': str(target),
                'parent': parent,
                'entries': entries,
            })
        except (OSError, PermissionError) as e:
            return Response(
                {'detail': f'Impossible de lire le répertoire: {e!s}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    # ── Tâches automatiques ────────────────────────────────────────────────

    def _latest_backup_file(self):
        """Retourne le fichier de backup le plus récent ou None."""
        backup_dir = _get_backup_dir()
        if not backup_dir.exists():
            return None
        backups = [
            f for f in backup_dir.iterdir()
            if f.is_file() and f.name.startswith('backup-')
            and (f.name.endswith('.sql') or f.name.endswith('.sql.gz'))
        ]
        if not backups:
            return None
        return max(backups, key=lambda p: p.stat().st_mtime)

    @action(detail=False, methods=['get'])
    def scheduled_tasks(self, request):
        """État des tâches automatiques : dernière exécution, statut, prochaine.

        Statuts possibles par tâche :
        ok | pending | late | never | disabled | misconfigured | info
        """
        from datetime import timedelta

        from django.db.models import Max

        from ..models import OrderSchedule, PharmacySettings

        now = timezone.localtime()
        ps, _ = PharmacySettings.objects.get_or_create(pk=1)
        tasks = []

        def _aware(mtime):
            return timezone.make_aware(datetime.fromtimestamp(mtime))

        # ── 1. Sauvegarde de la base ──────────────────────────────────────
        interval = ps.backup_interval_minutes or 1440
        latest = self._latest_backup_file()
        last_run = _aware(latest.stat().st_mtime) if latest else None
        # backup_time peut être une chaîne brute (défaut non normalisé en
        # mémoire après get_or_create) — accepter time ET "HH:MM[:SS]".
        backup_time = ps.backup_time
        if hasattr(backup_time, 'hour'):
            bh, bm = backup_time.hour, backup_time.minute
        else:
            bh, bm = (int(x) for x in str(backup_time).split(':')[:2])
        schedule_txt = (
            f"Tous les jours à {bh:02d}:{bm:02d}"
            if interval >= 1440 else f"Toutes les {interval} min"
        )
        if not ps.backup_enabled:
            backup_status = 'disabled'
        elif last_run is None:
            backup_status = 'never'
        else:
            age_min = (now - last_run).total_seconds() / 60
            # Tolérance : intervalle + 50 % + 1 h (fenêtre horaire + boucle 5 min)
            backup_status = 'late' if age_min > interval * 1.5 + 60 else 'ok'
        next_run = None
        if ps.backup_enabled:
            if interval >= 1440:
                scheduled = now.replace(
                    hour=bh, minute=bm,
                    second=0, microsecond=0,
                )
                next_run = scheduled if scheduled > now else scheduled + timedelta(days=1)
            elif last_run:
                next_run = last_run + timedelta(minutes=interval)
            else:
                next_run = now
        tasks.append({
            'id': 'backup', 'enabled': ps.backup_enabled,
            'schedule': schedule_txt,
            'last_run': last_run.isoformat() if last_run else None,
            'next_run': next_run.isoformat() if next_run else None,
            'status': backup_status,
            'detail': f"{latest.name} ({latest.stat().st_size / (1024 * 1024):.1f} Mo)" if latest else '',
            'can_run': True,
        })

        # ── 2. Base backup PITR (toutes les 6 h via backup_scheduler) ─────
        base_dir = _get_backup_dir() / 'base'
        base_last = None
        if base_dir.exists():
            bases = [d for d in base_dir.iterdir() if d.is_dir() and d.name.startswith('base-')]
            if bases:
                base_last = _aware(max(bases, key=lambda p: p.stat().st_mtime).stat().st_mtime)
        if base_last is None:
            base_status = 'never'
        else:
            base_status = 'late' if (now - base_last) > timedelta(hours=12) else 'ok'
        tasks.append({
            'id': 'base_backup', 'enabled': True,
            'schedule': 'Toutes les 6 h',
            'last_run': base_last.isoformat() if base_last else None,
            'next_run': (base_last + timedelta(hours=6)).isoformat() if base_last else now.isoformat(),
            'status': base_status,
            'detail': '',
            'can_run': True,
        })

        # ── 3. Recalcul mensuel des seuils de stock ───────────────────────
        last_levels = ps.last_stock_analytics_run
        if last_levels is None:
            levels_status = 'never'
        else:
            levels_status = 'late' if (now - last_levels) > timedelta(days=45) else 'ok'
        tasks.append({
            'id': 'stock_levels', 'enabled': True,
            'schedule': 'Une fois par mois (rattrapage auto)',
            'last_run': last_levels.isoformat() if last_levels else None,
            'next_run': None,
            'status': levels_status,
            'detail': '',
            'can_run': True,
        })

        # ── 4. Rapport mensuel automatique ────────────────────────────────
        has_channel = (
            bool((ps.report_recipients_email or '').strip())
            or ps.report_send_whatsapp
            or ps.report_send_telegram
        )
        sent = ps.last_monthly_report_sent
        sent_this_month = sent and (sent.year, sent.month) == (now.year, now.month)
        if not ps.monthly_report_enabled:
            report_status = 'disabled'
        elif not has_channel:
            report_status = 'misconfigured'
        elif sent_this_month:
            report_status = 'ok'
        elif now.day < ps.monthly_report_day:
            report_status = 'pending'
        elif now.day > ps.monthly_report_day + 1:
            # Le scheduler retente chaque jour — toujours rien au bout de 24 h = problème
            report_status = 'late'
        else:
            report_status = 'pending'
        tasks.append({
            'id': 'monthly_report', 'enabled': ps.monthly_report_enabled,
            'schedule': f"Le {ps.monthly_report_day} de chaque mois",
            'last_run': sent.isoformat() if sent else None,
            'next_run': None,
            'status': report_status,
            'detail': '',
            # send_monthly_report sort en WARNING si désactivé ou sans canal :
            # lancer un envoi voué à l'échec afficherait un faux « succès ».
            'can_run': ps.monthly_report_enabled and has_channel,
        })

        # ── 5. Rétention des données (quotidienne si activée) ─────────────
        last_ret = ps.last_retention_run
        if not ps.retention_enabled:
            ret_status = 'disabled'
        elif last_ret is None:
            ret_status = 'never'
        else:
            ret_status = 'late' if (now - last_ret) > timedelta(hours=36) else 'ok'
        tasks.append({
            'id': 'retention', 'enabled': ps.retention_enabled,
            'schedule': 'Quotidienne',
            'last_run': last_ret.isoformat() if last_ret else None,
            'next_run': None,
            'status': ret_status,
            'detail': '',
            'can_run': False,  # destructif — déclencheur manuel dans Maintenance
        })

        # ── 6. Commandes automatiques planifiées ──────────────────────────
        active_schedules = OrderSchedule.objects.filter(is_active=True)
        sched_count = active_schedules.count()
        last_order_run = active_schedules.aggregate(m=Max('last_run'))['m']
        tasks.append({
            'id': 'order_schedules', 'enabled': sched_count > 0,
            'schedule': f'{sched_count} planification(s) active(s) — vérification toutes les 10 min',
            'last_run': last_order_run.isoformat() if last_order_run else None,
            'next_run': None,
            'status': 'ok' if sched_count > 0 else 'disabled',
            'detail': '',
            'can_run': sched_count > 0,
        })

        # ── 7. Mise à jour automatique (timer systemd sur l'hôte) ─────────
        app_dir = os.environ.get('APP_DIR', '/opt/zenith-pharma')
        conf_file = os.path.join(app_dir, 'update-time.conf')
        update_time = '02:00'
        auto_update_enabled = True
        if os.path.exists(conf_file):
            try:
                with open(conf_file, 'r') as f:
                    content = f.read().strip()
                import re
                if content.startswith('DISABLED'):
                    auto_update_enabled = False
                elif re.match(r'^([01][0-9]|2[0-3]):[0-5][0-9]$', content):
                    update_time = content
            except Exception:
                pass
        tasks.append({
            'id': 'auto_update', 'enabled': auto_update_enabled,
            'schedule': f"Tous les jours à {update_time}" if auto_update_enabled else 'Désactivée',
            'last_run': None,
            'next_run': None,
            'status': 'info' if auto_update_enabled else 'disabled',
            'detail': '',
            'can_run': False,  # bouton dédié dans l'onglet Mise à jour
        })

        late_count = sum(1 for t in tasks if t['status'] in ('late', 'never', 'misconfigured'))
        return Response({'tasks': tasks, 'late_count': late_count})

    # Commandes lançables depuis le panneau des tâches.
    # stock_levels passe par l'endpoint dédié maintenance/stock_levels_recalc/
    # (job en arrière-plan avec progression) et retention reste manuelle
    # (destructif — Maintenance > Nettoyage).
    # - async_=True : commande lourde (pg_dump, pg_basebackup) — thread de
    #   fond + polling via scheduled_task_status. En synchrone, un backup
    #   dépassant le proxy_read_timeout nginx (300 s) renverrait un 504
    #   pendant que le dump continue en silence.
    # - async_=False : commande bornée → exécutée dans la requête.
    # marker : chaîne attendue dans stdout confirmant le succès
    # (None = un envoi partiel n'est pas un crash).
    RUNNABLE_TASKS = {
        'backup': {
            'cmd': ('backup_database',),
            'audit': 'Backup lancé depuis le panneau des tâches',
            'async': True, 'marker': 'Backup created',
        },
        'base_backup': {
            'cmd': ('base_backup',),
            'audit': 'Base backup PITR lancé depuis le panneau des tâches',
            'async': True, 'marker': '[OK]',
        },
        'monthly_report': {
            'cmd': ('send_monthly_report', '--force'),
            'audit': 'Rapport mensuel forcé depuis le panneau des tâches',
            'async': False, 'marker': None,
        },
        'order_schedules': {
            'cmd': ('run_order_schedules',),
            'audit': 'Vérification des commandes planifiées lancée',
            'async': False, 'marker': None,
        },
    }

    # Verrou anti double-lancement par tâche (cache.add atomique, posé par la
    # vue) — expire seul si le process meurt en plein job. Les commandes
    # elles-mêmes n'ont aucun verrou : sans ça, un run manuel pouvait croiser
    # la sauvegarde planifiée ou un double-clic lançait deux pg_dump.
    TASK_LOCK_TTL_SYNC = 600    # commandes bornées (SMTP, planifications)
    TASK_LOCK_TTL_ASYNC = 7200  # backups : pas de callback de progression
    TASK_JOB_TTL = 7200

    @staticmethod
    def _task_lock_key(task_id):
        return f'systemadmin_task_lock_{task_id}'

    @staticmethod
    def _task_job_key(task_id):
        return f'systemadmin_task_job_{task_id}'

    def _run_scheduled_task_thread(self, task_id, cmd_args, marker):
        """Exécute la commande en arrière-plan ; état publié dans le cache."""
        job_key = self._task_job_key(task_id)
        lock_key = self._task_lock_key(task_id)
        # L'état 'running' est posé par la vue avant le démarrage du thread :
        # un poll ne peut jamais tomber sur 'idle' entre le 202 et le lancement.
        out = StringIO()
        err = StringIO()
        try:
            call_command(*cmd_args, stdout=out, stderr=err)
            output = out.getvalue()
            error_output = err.getvalue()
            ok = marker is None or marker in output
            if not ok:
                error_output = error_output or 'Aucune confirmation de succès.'
            cache.set(job_key, {
                'status': 'done' if ok else 'error',
                'output': output[-2000:], 'error': error_output[-500:],
                'started_at': (cache.get(job_key) or {}).get('started_at'),
                'finished_at': timezone.now().isoformat(),
            }, timeout=self.TASK_JOB_TTL)
        except Exception as e:
            logger.error(f"[ScheduledTask] Erreur {task_id}: {e}", exc_info=True)
            cache.set(job_key, {
                'status': 'error',
                'output': out.getvalue()[-2000:], 'error': str(e),
                'finished_at': timezone.now().isoformat(),
            }, timeout=self.TASK_JOB_TTL)
        finally:
            cache.delete(lock_key)
            connection.close()

    @action(detail=False, methods=['get'])
    def scheduled_task_status(self, request):
        """État d'exécution d'une tâche (polling après run_scheduled_task)."""
        task_id = request.query_params.get('task')
        if task_id not in self.RUNNABLE_TASKS:
            return Response(
                {'detail': 'Tâche inconnue.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        state = cache.get(self._task_job_key(task_id))
        if not state:
            return Response({'status': 'idle'})
        # Job marqué en cours mais verrou expiré → process mort en plein run
        if state.get('status') == 'running' and \
                cache.get(self._task_lock_key(task_id)) is None:
            state['status'] = 'error'
            state['error'] = 'Tâche interrompue (redémarrage du serveur ?)'
            cache.set(self._task_job_key(task_id), state, timeout=self.TASK_JOB_TTL)
        return Response(state)

    @action(detail=False, methods=['post'])
    def run_scheduled_task(self, request):
        """Exécute immédiatement une tâche automatique.

        Tâches ``async`` → 202 + thread de fond (poll
        ``scheduled_task_status``) ; les autres → réponse synchrone.
        """
        task_id = request.data.get('task')
        entry = self.RUNNABLE_TASKS.get(task_id)
        if not entry:
            return Response(
                {'detail': 'Tâche inconnue ou non lançable manuellement.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lock_ttl = (
            self.TASK_LOCK_TTL_ASYNC if entry['async'] else self.TASK_LOCK_TTL_SYNC
        )
        if not cache.add(
            self._task_lock_key(task_id), timezone.now().isoformat(), timeout=lock_ttl,
        ):
            return Response(
                {'detail': 'Cette tâche est déjà en cours d\'exécution.'},
                status=status.HTTP_409_CONFLICT,
            )

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='SystemAdmin',
            object_id=0,
            description=entry['audit'],
            request=request,
        )

        if entry['async']:
            # Poser l'état AVANT le thread : sinon un poll arrivant avant le
            # premier cache.set du thread lirait 'idle' → faux échec côté front.
            cache.set(self._task_job_key(task_id), {
                'status': 'running', 'output': '', 'error': '',
                'started_at': timezone.now().isoformat(), 'finished_at': None,
            }, timeout=self.TASK_JOB_TTL)
            t = threading.Thread(
                target=self._run_scheduled_task_thread,
                args=(task_id, entry['cmd'], entry['marker']),
                daemon=True,
            )
            t.start()
            return Response({
                'started': True,
                'poll_url': f'/api/system-admin/scheduled_task_status/?task={task_id}',
            }, status=status.HTTP_202_ACCEPTED)

        out = StringIO()
        err = StringIO()
        try:
            call_command(*entry['cmd'], stdout=out, stderr=err)
            output = out.getvalue()
            error_output = err.getvalue()
            marker = entry['marker']
            if marker and marker not in output:
                return Response({
                    'success': False,
                    'output': output[-2000:],
                    'error': (error_output or 'Aucune confirmation de succès.')[-500:],
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            return Response({
                'success': True,
                'output': output[-2000:],
                'error': error_output[-500:],
            })
        except CommandError as e:
            return Response({
                'success': False,
                'output': out.getvalue()[-2000:],
                'error': str(e),
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'output': out.getvalue()[-2000:],
                'error': str(e),
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        finally:
            cache.delete(self._task_lock_key(task_id))

    # ── Diagnostics de la configuration ────────────────────────────────────

    @action(detail=False, methods=['get'])
    def diagnostics(self, request):
        """Vérifications de la configuration système.

        Chaque check : {id, category, status, message, detail}
        Statuts : ok | warning | error | info
        """
        import shutil

        from ..models import PharmacySettings

        checks = []
        ps, _ = PharmacySettings.objects.get_or_create(pk=1)

        def add(check_id, category, check_status, message, detail=''):
            checks.append({
                'id': check_id, 'category': category,
                'status': check_status, 'message': message, 'detail': detail,
            })

        # ── Base de données ──────────────────────────────────────────────
        try:
            t0 = time.time()
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                cursor.fetchone()
            add('database', 'system', 'ok',
                'Base de données PostgreSQL accessible',
                f"{(time.time() - t0) * 1000:.0f} ms")
        except Exception as e:
            add('database', 'system', 'error',
                'Base de données inaccessible', str(e)[:200])

        # ── Cache / Redis ────────────────────────────────────────────────
        try:
            cache.set('_diag_ping', 'pong', timeout=10)
            if cache.get('_diag_ping') == 'pong':
                add('redis', 'system', 'ok', 'Cache Redis opérationnel')
            else:
                add('redis', 'system', 'error', 'Cache : lecture impossible après écriture')
            cache.delete('_diag_ping')
        except Exception as e:
            add('redis', 'system', 'error', 'Cache Redis injoignable', str(e)[:200])

        # ── Espace disque ────────────────────────────────────────────────
        try:
            usage = shutil.disk_usage(str(Path(settings.BASE_DIR).parent))
            free_gb = usage.free / (1024 ** 3)
            free_pct = usage.free / usage.total * 100
            if free_pct < 5 or free_gb < 1:
                disk_status = 'error'
            elif free_pct < 15 or free_gb < 5:
                disk_status = 'warning'
            else:
                disk_status = 'ok'
            add('disk', 'system', disk_status,
                f"Espace disque libre : {free_gb:.1f} Go ({free_pct:.0f} %)",
                'Seuils : alerte < 15 % ou < 5 Go, critique < 5 % ou < 1 Go')
        except Exception as e:
            add('disk', 'system', 'warning', 'Espace disque non mesurable', str(e)[:200])

        # ── Licence ──────────────────────────────────────────────────────
        try:
            from api.utils_licence import valider_licence_systeme
            is_valid, message, _payload = valider_licence_systeme()
            add('licence', 'system', 'ok' if is_valid else 'error',
                'Licence valide' if is_valid else 'Licence invalide', message or '')
        except Exception as e:
            add('licence', 'system', 'warning', 'Statut licence non vérifiable', str(e)[:200])

        # ── Dossier de sauvegarde ────────────────────────────────────────
        backup_dir = _get_backup_dir()
        if not backup_dir.exists():
            add('backup_dir', 'backups', 'error',
                'Dossier de sauvegarde inexistant', str(backup_dir))
        elif not os.access(backup_dir, os.W_OK):
            add('backup_dir', 'backups', 'error',
                'Dossier de sauvegarde non accessible en écriture', str(backup_dir))
        else:
            add('backup_dir', 'backups', 'ok',
                'Dossier de sauvegarde accessible', str(backup_dir))

        # ── Alertes de cohérence (source unique : settings_validation) ────
        # Émises telles quelles ; les zones saines reçoivent un check « ok ».
        from ..services.settings_validation import validate_pharmacy_settings

        config_warnings = validate_pharmacy_settings(ps)
        warned_check_ids = set()
        for w in config_warnings:
            warned_check_ids.add(w['check_id'])
            add(w['check_id'], w['category'], w['severity'], w['message'], w['detail'])

        # Destinations externes configurées et joignables (les injoignables
        # sont déjà remontées en warning ci-dessus).
        for check_id, label, raw_path in (
            ('backup_dir_secondary', 'Sauvegarde secondaire', ps.secondary_backup_path),
            ('backup_dir_ext1', 'Destination externe 1', ps.external_backup_path_1),
            ('backup_dir_ext2', 'Destination externe 2', ps.external_backup_path_2),
            ('backup_dir_ext3', 'Destination externe 3', ps.external_backup_path_3),
            ('backup_dir_gdrive', 'Dossier Google Drive', ps.google_drive_backup_path),
        ):
            raw_path = (raw_path or '').strip()
            if not raw_path or check_id in warned_check_ids:
                continue
            p = Path(raw_path)
            if not os.access(p, os.W_OK):
                add(check_id, 'backups', 'warning',
                    f'{label} non accessible en écriture', raw_path)
            else:
                add(check_id, 'backups', 'ok', f'{label} accessible', raw_path)

        if ps.cloud_backup_enabled and 'cloud_backup' not in warned_check_ids:
            add('cloud_backup', 'backups', 'ok',
                'Sauvegarde cloud configurée',
                'La connectivité réelle est vérifiée à chaque backup')

        if ps.monthly_report_enabled:
            if 'monthly_report_channel' not in warned_check_ids:
                add('monthly_report_channel', 'notifications', 'ok',
                    'Rapport mensuel : canal d\'envoi configuré')
            if (ps.report_recipients_email or '').strip() and 'smtp' not in warned_check_ids:
                add('smtp', 'notifications', 'ok',
                    'Serveur SMTP configuré', settings.EMAIL_HOST)

        if ps.telegram_enabled and 'telegram' not in warned_check_ids:
            add('telegram', 'notifications', 'ok',
                'Bot Telegram configuré',
                'Bouton « Tester » disponible dans Paramètres > Notifications')

        if ps.whatsapp_enabled and 'whatsapp' not in warned_check_ids:
            add('whatsapp', 'notifications', 'ok',
                'WhatsApp Business configuré',
                'Bouton « Tester » disponible dans Paramètres > Notifications')

        errors = sum(1 for c in checks if c['status'] == 'error')
        warnings = sum(1 for c in checks if c['status'] == 'warning')
        return Response({'checks': checks, 'errors': errors, 'warnings': warnings})
