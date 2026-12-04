import unittest
from types import SimpleNamespace
from decimal import Decimal
from app.api.routes.dashboard import serialize_claim, serialize_followup

class DashboardClaimsTests(unittest.TestCase):
    def test_effective_status(self):
        claim = SimpleNamespace(id='id', claim_number='demo', payer_name='payer', provider_name='provider', date_of_service='2026-10-01', billed_amount=Decimal('1250.00'), status='submitted', updated_at=None, patient_name='private', member_id='private')
        result = serialize_claim((claim, 'under_review'))
        self.assertEqual(result['status'], 'under_review')
        self.assertEqual(result['stored_status'], 'submitted')
        self.assertEqual(result['billed_amount'], '1250.00')
        self.assertNotIn('patient_name', result)
        self.assertNotIn('member_id', result)
        self.assertEqual(serialize_claim((claim, None))['status'], 'submitted')

    def test_followup_preserves_values(self):
        followup = SimpleNamespace(id='id', call_id='call', claim_status='under_review', representative_name='John', reference_number='12978', processing_timeline='within business days', created_at=None)
        result = serialize_followup((followup, 'completed', 'claim_followup_completed'))
        self.assertEqual(result['processing_timeline'], 'within business days')
        self.assertEqual(result['call_id'], 'call')
