# Generated manually on 2026-11-30

import django.core.validators
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0311_cloturecaisse_ventes_snapshot'),
    ]

    operations = [
        migrations.AddField(
            model_name='fournisseur',
            name='taux_precompte',
            field=models.DecimalField(decimal_places=2, default=2.0, help_text='Taux de précompte (%) ajouté aux règlements du fournisseur. 0 = aucun précompte.', max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal('0')), django.core.validators.MaxValueValidator(Decimal('100'))]),
        ),
    ]
