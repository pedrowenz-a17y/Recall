"""Run one Firebase target and report a short, sanitized error in GitHub Actions."""
import json
import re
import subprocess
import sys


def report(message):
    text = re.sub(r'https?://([^/?\s]+)[^\s]*', r'\1', message)
    text = re.sub(r'[^\s]{65,}|[\w.+-]+@[\w.-]+|AIza[\w-]+|ya29\.[\w.-]+', '[redacted]', text)
    return ' '.join(text.split())[:650].replace('%', '%25')


def main(target):
    if target not in ('hosting', 'firestore'):
        raise SystemExit('Invalid Firebase target')
    result = subprocess.run([
        'npx', '--yes', 'firebase-tools@15.38.1', 'deploy', '--project', 'recall-806ea',
        '--only', target, '--non-interactive', '--json',
    ], stdout=subprocess.PIPE, text=True)
    if result.returncode:
        try:
            error = json.loads(result.stdout).get('error')
        except (ValueError, AttributeError):
            error = None
        if not isinstance(error, str) or not error:
            error = 'Firebase CLI failed without a JSON error. Check the job log.'
        print(f'::error title=Firebase {target}::{report(error)}')
        raise SystemExit(result.returncode)
    print(f'Firebase {target} publicado no projeto recall-806ea.')


if __name__ == '__main__':
    main(sys.argv[1])
