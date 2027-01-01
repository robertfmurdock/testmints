"""Exercise GitHub's newest-first status pages without contacting GitHub."""
import json
import os
import subprocess
import unittest
from unittest.mock import patch

from registry import history, record


@patch.dict(os.environ, GITHUB_REPOSITORY="test/mints")
class DistributionHistoryTest(unittest.TestCase):
    def test_when_a_new_attempt_follows_clearance_only_the_latest_status_counts(self):
        pages = [
            [{"context": "distribution/1.0.10/Central", "state": "pending"},
             {"context": "distribution/1.0.1/Portal/mint.logs", "state": "pending"}],
            [{"context": "distribution/1.0.1/Portal/mint.logs", "state": "pending",
              "description": "Tools Portal retry cleared"},
             {"context": "distribution/1.0.1/Portal/mint.action", "state": "pending",
              "description": "Tools Portal retry cleared"},
             {"context": "distribution/1.0.1/Central", "state": "success"}],
        ]
        with patch("subprocess.check_output", return_value=json.dumps(pages)) as read:
            states = history("1.0.1", "original-commit")

        self.assertEqual({
            "Central": "SUCCESS",
            "Portal/mint.logs": "PENDING",
            "Portal/mint.action": "CLEARED",
        }, states)
        command, = read.call_args.args
        self.assertIn("--paginate", command)
        self.assertIn("--slurp", command)
        self.assertIn("repos/test/mints/commits/original-commit/statuses?per_page=100", command)

    def test_when_quota_defers_central_a_new_runner_can_distinguish_it_from_a_lost_response(self):
        with patch("subprocess.run") as write:
            record("1.0.1", "original-commit", "Central", "DEFERRED")
        command, = write.call_args.args
        status = dict(field.split("=", 1) for field in command if "=" in field)
        with patch("subprocess.check_output", return_value=json.dumps([[status]])):
            states = history("1.0.1", "original-commit")

        self.assertEqual("pending", status["state"])
        self.assertEqual({"Central": "DEFERRED"}, states)

    def test_when_pagination_fails_the_first_page_cannot_authorize_a_retry(self):
        partial = [[{"context": "distribution/1.0.1/Portal/mint.logs", "state": "pending",
                     "description": "Tools Portal retry cleared"}]]
        error = subprocess.CalledProcessError(1, "gh", output=json.dumps(partial))
        with patch("subprocess.check_output", side_effect=error), self.assertRaises(subprocess.CalledProcessError):
            history("1.0.1", "original-commit")

    def test_when_an_operator_clears_one_plugin_the_status_is_bound_to_its_release(self):
        with patch("subprocess.run") as write:
            record("1.0.1", "original-commit", "Portal/mint.logs", "CLEARED")

        command, = write.call_args.args
        self.assertIn("repos/test/mints/statuses/original-commit", command)
        self.assertIn("context=distribution/1.0.1/Portal/mint.logs", command)
        self.assertIn("state=pending", command)
        self.assertIn("description=Tools Portal retry cleared", command)
        self.assertTrue(write.call_args.kwargs["check"])


if __name__ == "__main__":
    unittest.main()
