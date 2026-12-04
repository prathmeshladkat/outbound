import unittest
from app.services.claim_workflow import DemoAuthorization, validate_followup, ClaimWorkflow

class PolicyTests(unittest.IsolatedAsyncioTestCase):
    def test_confirmation(self):
        auth = DemoAuthorization()
        for text in ['yes', 'I am not an authorized Demo Insurance claims representative', 'hello']:
            auth.observe(text)
            self.assertFalse(auth.confirmed)
        auth.observe('I am an authorized Demo Insurance claims representative.')
        self.assertTrue(auth.confirmed)
    def test_validation(self):
        self.assertEqual(validate_followup({'claim_status':'under_review'})['reference_number'],None)
        for args in [{'claim_status':'invented'}, {'claim_status':'paid','call_id':'other'}, {'claim_status':'paid','reference_number':'x'*101}]:
            with self.assertRaises(ValueError): validate_followup(args)
    async def test_no_database_before_authorization(self):
        def forbidden(): raise AssertionError('database accessed')
        workflow = ClaimWorkflow('70000000-0000-4000-8000-000000000002', forbidden, lambda: True)
        self.assertFalse((await workflow.execute('get_claim_details', {}))['ok'])
        workflow.authorization.confirmed = True
        workflow.allowed = lambda: False
        self.assertFalse((await workflow.execute('save_claim_followup', {'claim_status':'paid'}))['ok'])
