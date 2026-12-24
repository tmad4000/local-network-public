"""Classify explicit display labels, never ID shape, name length or first names."""
import hashlib,re,unicodedata

def identity_label(person):
    recorded=str(person.get('name') or '').strip()
    label=' '.join(unicodedata.normalize('NFKC',recorded).split())
    generic=re.fullmatch(r'(?:unknown|unidentified|unnamed|unspecified)(?: (?:person|participant|contact|sender|member))?(?:[ #:_-]*\d+)?|(?:person|participant|contact|sender|member)[ #:_-]*\d+|[-—?]+',label,re.I)
    phone=bool(re.fullmatch(r'[+\d().\s-]+',label) and re.search(r'\d',label))
    email=bool(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',label))
    explicit=str(person.get('identity_status') or person.get('identity_confidence') or '').casefold()
    if not label or generic or phone or email:
        key=hashlib.sha256(str(person['person_id']).encode()).hexdigest()[:8]
        return dict(identity='unidentified',name='Unidentified person · '+key,recorded_label=recorded)
    uncertain=explicit in {'unresolved','ambiguous','unverified_name','source_label_only','name_only','review_required','verified_sender_account_name_unresolved','unresolved_name','ambiguous_name'}
    return dict(identity='uncertain' if uncertain else 'identified',name=label,recorded_label=recorded)
