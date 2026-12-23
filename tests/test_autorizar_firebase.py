"""Exercise the Cloud Shell setup with a fake gcloud. Never call Google APIs."""
import unittest
from unittest.mock import patch

from scripts import autorizar_firebase as setup


class AuthorizationTest(unittest.TestCase):
    def setUp(self):
        self.writes = []
        self.accounts = []
        self.pools = []
        self.providers = []
        self.project = setup.NUMBER
        self.roles = []
        self.provider = {
            "state": "ACTIVE", "oidc": {"issuerUri": setup.ISSUER},
            "attributeMapping": setup.MAPPING, "attributeCondition": setup.CONDITION,
        }

    def cloud(self, *args, write=False):
        if write:
            self.writes.append(args)
            if "create-oidc" in args:
                self.providers.append({"name": setup.RESOURCE + "/providers/" + setup.PROVIDER})
                self.assertIn("--attribute-condition=" + setup.CONDITION, args)
            return
        if args[:2] == ("projects", "describe"):
            return {"projectNumber": self.project}
        if args[:2] == ("projects", "get-iam-policy"):
            return {"bindings": self.roles}
        if args[:2] == ("iam", "service-accounts"):
            return self.accounts if args[2] == "list" else {}
        if args[2] == "list":
            return self.pools
        if args[2:4] == ("providers", "list"):
            return self.providers
        if args[2:4] == ("providers", "describe"):
            return self.provider
        self.fail(args)

    def run_setup(self, confirmation="SIM"):
        with patch.object(setup, "cloud", side_effect=self.cloud), patch("builtins.input", return_value=confirmation), \
                patch("time.sleep"), patch("builtins.print"):
            setup.configure()

    def test_new(self):
        self.run_setup()
        self.assertEqual([a[3] for a in self.writes if a[0] == "projects"], ["--member=serviceAccount:" + setup.EMAIL] * len(setup.ROLES))
        self.assertTrue(any("--role=roles/serviceusage.serviceUsageConsumer" in a for a in self.writes))
        self.assertIn("--member=" + setup.MEMBER, self.writes[-1])
        self.assertIn("--role=roles/iam.workloadIdentityUser", self.writes[-1])
        self.assertFalse(any("keys" in a for a in self.writes))

    def test_cancel(self):
        with self.assertRaises(SystemExit):
            self.run_setup("")
        self.assertEqual(self.writes, [])

    def test_wrong_project(self):
        self.project = "123"
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertEqual(self.writes, [])

    def test_unknown_account(self):
        self.accounts = [{"email": setup.EMAIL, "displayName": "Different"}]
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertFalse(any("add-iam-policy-binding" in a for a in self.writes))

    def test_privileged_account(self):
        self.roles = [{"role": "roles/owner", "members": ["serviceAccount:" + setup.EMAIL]}]
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertFalse(any("add-iam-policy-binding" in a for a in self.writes))

    def test_unrestricted_provider(self):
        self.provider["attributeCondition"] = "true"
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertFalse(any("add-iam-policy-binding" in a for a in self.writes))

    def test_console_resources(self):
        self.accounts = [{"email": setup.EMAIL, "displayName": "recall-github"}]
        self.pools = [{"name": setup.RESOURCE, "state": "ACTIVE", "displayName": "recall-github"}]
        self.run_setup()
        self.assertFalse(any("create" in a for a in self.writes))
        self.assertIn("recall-github@recall-806ea.iam.gserviceaccount.com", self.writes[-1])

    def test_disabled_account(self):
        self.accounts = [{"email": setup.EMAIL, "displayName": "recall-github", "disabled": True}]
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertFalse(any("add-iam-policy-binding" in a for a in self.writes))

    def test_repeat(self):
        self.accounts = [{"email": setup.EMAIL, "displayName": setup.LABEL}]
        self.pools = [{"name": setup.RESOURCE, "state": "ACTIVE", "displayName": setup.LABEL}]
        self.providers = [{"name": setup.RESOURCE + "/providers/" + setup.PROVIDER}]
        self.run_setup()
        self.assertFalse(any("create" in a or "create-oidc" in a for a in self.writes))
