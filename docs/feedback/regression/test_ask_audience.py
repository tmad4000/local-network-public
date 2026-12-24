import unittest
from ask_audience import Evidence, classify


class AudienceTests(unittest.TestCase):
    def test_fictional_cases(self):
        # MF-C4. The speaker is Sam and the owner is Alex unless overridden.
        cases = [
            ('Alex, send it', dict(targets=('alex',)), 'direct'),
            ('Two people called Alex', dict(ambiguous=True), 'unclear'),
            ('Jo, ask Alex', dict(targets=('jo',)), 'other'),
            ('Anyone else? Reply to Alex', dict(broadcast=True), 'group'),
            ('Can you both review?', dict(targets=('alex','jo')), 'direct'),
            ('Forwarded RSVP', dict(thread='direct',forwarded_only=True), 'unclear'),
            ('Can someone host?', dict(broadcast=True), 'group'),
            ('Before joining', dict(member_at_send=False,broadcast=True), 'unclear'),
            ('Missing membership', dict(member_at_send=None,broadcast=True), 'unclear'),
            ('Outgoing', dict(sender='alex'), 'outgoing'),
            ('No resolved recipient', {}, 'unclear'),
            ('Unverified model suggestion', dict(targets=('alex',),model_only=True), 'unclear'),
            ('One to one', dict(thread='direct'), 'direct'),
            ('Source unavailable', dict(source='',targets=('alex',)), 'unclear'),
            ('Contradictory evidence', dict(broadcast=True,targets=('alex',)), 'unclear'),
            ('Held', dict(visibility='confidential'), None),
            ('Restricted', dict(visibility='romantic'), None),
        ]
        for title, override, expected in cases:
            with self.subTest(title=title):
                row = Evidence(**(dict(source='fixture',sender='sam',thread='group',
                                       member_at_send=True) | override))
                result = classify(row, 'alex')
                self.assertEqual(result and result[0], expected)
                if result:
                    self.assertTrue(result[1])
