"""
Helper functions for creating explicit audit log entries.
Centralizes audit logging logic for consistent, readable audit trails.
"""
import re

from .models import AuditLog


def _redact_audit_details(value):
    if isinstance(value, dict):
        result = {}
        for key, item in value.items():
            normalized = re.sub(r'[^a-z0-9]', '', str(key).lower())
            sensitive = normalized in {'authorization', 'cookie', 'setcookie', 'keyday', 'pwd'} or any(
                marker in normalized for marker in ('password', 'passwd', 'token', 'secret', 'apikey', 'accesskey', 'privatekey')
            )
            result[key] = '[REDACTED]' if sensitive else _redact_audit_details(item)
        return result
    if isinstance(value, (list, tuple)):
        return [_redact_audit_details(item) for item in value]
    return value


def log_audit(user, action, model_name, object_id, description, details=None, request=None):
    """
    Crée un log d'audit explicite avec description lisible.
    
    Args:
        user: L'utilisateur effectuant l'action (User instance)
        action: Le type d'action (AuditLog.Action choice)
        model_name: Nom du modèle concerné (str)
        object_id: ID de l'objet concerné (int/str)
        description: Description lisible de l'action (str)
        details: Détails supplémentaires en JSON (dict, optional)
        request: L'objet request pour extraire l'IP (optional)
    
    Returns:
        AuditLog: L'instance créée
    """
    ip_address = None
    if request:
        # Obtenir l'IP, en tenant compte des proxies.
        # NUM_PROXIES=1 : l'IP client réelle est l'entrée la plus à DROITE de
        # X-Forwarded-For (ajoutée par nginx). L'entrée de gauche est forgeable
        # par le client → ne jamais la prendre comme IP de confiance.
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip_address = x_forwarded_for.split(',')[-1].strip()
        else:
            ip_address = request.META.get('REMOTE_ADDR')
    
    try:
        # S'assurer que la description est une chaîne Unicode propre
        safe_description = str(description)
        
        return AuditLog.objects.create(
            user=user if user and user.is_authenticated else None,
            action=action,
            model_name=model_name,
            object_id=str(object_id) if object_id else None,
            description=safe_description,
            details=_redact_audit_details(details or {}),
            ip_address=ip_address
        )
    except Exception:
        # Le log d'audit ne doit JAMAIS bloquer l'opération principale
        return None
