# Generated manually on 2026-11-30

from django.db import migrations, models


class Migration(migrations.Migration):
    # Réintroduit Produit.public_price (retiré par 0074 puis jamais recréé).
    # Colonne nullable sans default : DDL metadata-only, aucun rewrite de table.

    dependencies = [
        ('api', '0312_fournisseur_taux_precompte'),
    ]

    operations = [
        migrations.AddField(
            model_name='produit',
            name='public_price',
            field=models.DecimalField(blank=True, decimal_places=2, help_text='Prix affiché en ligne (vide = prix de vente)', max_digits=10, null=True),
        ),
    ]
