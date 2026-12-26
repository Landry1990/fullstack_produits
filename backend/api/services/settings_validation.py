"""Validation de cohérence des paramètres pharmacie — alertes non bloquantes.

Un paramètre « activé » dont la configuration est incomplète échouait
silencieusement (rapport mensuel jamais envoyé, canal décoché, SMTP vide).
Source unique réutilisée par ``PUT /api/pharmacy-settings/`` (avertissements
à l'enregistrement) et par le diagnostic système
(``GET /api/system-admin/diagnostics/``).
"""
from pathlib import Path

from django.conf import settings as django_settings


def validate_pharmacy_settings(ps):
    """Retourne les alertes de cohérence sur une instance PharmacySettings.

    Chaque alerte : {
        'code':     identifiant stable — clé i18n front ``settings:warnings.<code>``,
        'check_id': id du check correspondant dans le diagnostic système,
        'category': 'backups' | 'notifications',
        'severity': 'error' | 'warning',
        'message':  texte français (fallback pour le front et les tests),
        'detail':   détails complémentaires,
        'params':   paramètres d'interpolation pour la traduction front,
    }
    """
    warnings = []

    def warn(code, check_id, category, severity, message, detail='', params=None):
        warnings.append({
            'code': code, 'check_id': check_id, 'category': category,
            'severity': severity, 'message': message, 'detail': detail,
            'params': params or {},
        })

    # ── Rapport mensuel ──────────────────────────────────────────────────
    if ps.monthly_report_enabled:
        has_email_rcpt = bool((ps.report_recipients_email or '').strip())
        if not (has_email_rcpt or ps.report_send_whatsapp or ps.report_send_telegram):
            warn('report_no_channel', 'monthly_report_channel', 'notifications', 'error',
                 'Rapport mensuel activé sans aucun canal d\'envoi',
                 'Configurez un email destinataire, WhatsApp ou Telegram')
        if has_email_rcpt and not getattr(django_settings, 'EMAIL_HOST_USER', ''):
            warn('smtp_missing', 'smtp', 'notifications', 'error',
                 'SMTP non configuré — les emails du rapport ne partiront pas',
                 'EMAIL_HOST_USER vide (variable d\'environnement)')
        if ps.report_send_whatsapp:
            if not ps.whatsapp_enabled:
                warn('report_whatsapp_disabled', 'monthly_report_channel', 'notifications', 'error',
                     'Rapport mensuel : envoi WhatsApp coché mais WhatsApp désactivé')
            elif not (ps.pharmacist_whatsapp_number or '').strip():
                warn('report_whatsapp_no_number', 'monthly_report_channel', 'notifications', 'error',
                     'Rapport mensuel WhatsApp : numéro WhatsApp du pharmacien manquant')
        if ps.report_send_telegram and not ps.telegram_enabled:
            warn('report_telegram_disabled', 'monthly_report_channel', 'notifications', 'error',
                 'Rapport mensuel : envoi Telegram coché mais Telegram désactivé')

    # ── Canaux de notification ───────────────────────────────────────────
    if ps.telegram_enabled and not (
        (ps.telegram_bot_token or '').strip() and (ps.telegram_chat_id or '').strip()
    ):
        warn('telegram_incomplete', 'telegram', 'notifications', 'error',
             'Telegram activé mais incomplet',
             'Token du bot ou Chat ID manquant')

    if ps.whatsapp_enabled and not (
        (ps.whatsapp_access_token or '').strip() and (ps.whatsapp_phone_id or '').strip()
    ):
        warn('whatsapp_incomplete', 'whatsapp', 'notifications', 'error',
             'WhatsApp activé mais incomplet',
             'Access Token ou Phone Number ID manquant')

    # ── Sauvegardes ──────────────────────────────────────────────────────
    if ps.cloud_backup_enabled:
        missing = [
            label for label, val in (
                ('endpoint', ps.cloud_backup_endpoint),
                ('bucket', ps.cloud_backup_bucket),
                ('access key', ps.cloud_backup_access_key),
                ('secret key', ps.cloud_backup_secret_key),
            ) if not (val or '').strip()
        ]
        if missing:
            warn('cloud_backup_incomplete', 'cloud_backup', 'backups', 'error',
                 'Sauvegarde cloud activée mais incomplète',
                 f"Champs manquants : {', '.join(missing)}",
                 params={'missing': ', '.join(missing)})

    for check_id, label, raw_path in (
        ('backup_dir_secondary', 'Sauvegarde secondaire', ps.secondary_backup_path),
        ('backup_dir_ext1', 'Destination externe 1', ps.external_backup_path_1),
        ('backup_dir_ext2', 'Destination externe 2', ps.external_backup_path_2),
        ('backup_dir_ext3', 'Destination externe 3', ps.external_backup_path_3),
        ('backup_dir_gdrive', 'Dossier Google Drive', ps.google_drive_backup_path),
    ):
        raw_path = (raw_path or '').strip()
        if raw_path and not Path(raw_path).exists():
            warn('backup_dest_unreachable', check_id, 'backups', 'warning',
                 f'{label} configurée mais injoignable', raw_path,
                 params={'label': label, 'path': raw_path})

    # `backup_retention_count or 30` dans backup_database : 0 retombe sur 30
    if ps.backup_enabled and not ps.backup_retention_count:
        warn('retention_zero', 'backup_retention', 'backups', 'warning',
             'Rétention des sauvegardes à 0 — la valeur par défaut (30) sera appliquée')

    return warnings
