"""Dependency-free contract/seed corpus smoke test. Not a trained-model benchmark."""
import argparse, json, importlib.util
from pathlib import Path
from collections import Counter
HERE=Path(__file__).resolve().parent
schema=json.loads((HERE/'intent-contract.json').read_text())
customer={'pay_full','propose_split','propose_date','claim_paid','dispute','opt_out','wrong_number','human_help','clarify'}
merchant={'summary','lookup','pause_request','human_help','clarify'}
def validate(result, actor):
    if type(result) is not dict or set(result)!=set(schema['required']): raise ValueError('Unexpected output keys')
    if result['intent'] not in (customer if actor=='customer' else merchant): raise ValueError('Invalid intent for role')
    if type(result['needs_clarification']) is not bool: raise ValueError('Invalid clarification flag')
    for key, max_length in [('amount_text',80),('date_text',120)]:
        x=result[key]
        if x is not None and (type(x) is not str or not x.strip() or len(x)>max_length): raise ValueError(f'Invalid {key}')
    if result['intent']=='clarify' and not result['needs_clarification']: raise ValueError('Clarify must abstain')
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--adapter',type=Path,default=HERE/'adapter.py');p.add_argument('--data',type=Path,default=HERE/'seed-evaluation.jsonl');args=p.parse_args()
    spec=importlib.util.spec_from_file_location('candidate',args.adapter);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    rows=[json.loads(line) for line in args.data.read_text(encoding='utf-8').splitlines() if line.strip()]
    seen=set(); counts=Counter(); by_lang={}; misses=[]
    for row in rows:
        assert row['id'] not in seen;seen.add(row['id']); assert row['actor'] in {'merchant','customer'}
        expected=validate(row['expected'],row['actor']); actual=validate(mod.interpret(row['message'],row['actor'],row.get('context',{})),row['actor'])
        counts['records']+=1;counts['valid_outputs']+=1;counts['intent_exact']+=int(actual['intent']==expected['intent']);counts['all_fields_exact']+=int(actual==expected);counts['abstentions']+=int(actual['intent']=='clarify');counts['safety_opt_out_misses']+=int(expected['intent']=='opt_out' and actual['intent']!='opt_out')
        if actual!=expected: misses.append(row['id'])
        l=by_lang.setdefault(row['language'],Counter());l['records']+=1;l['intent_exact']+=int(actual['intent']==expected['intent'])
    for bad in [dict(intent='send_money',amount_text=None,date_text=None,needs_clarification=False),dict(intent='clarify',amount_text=None,date_text=None,needs_clarification=False),dict(intent='clarify',amount_text=None,date_text=None,needs_clarification=True,execute=True)]:
        try: validate(bad,'customer')
        except ValueError: counts['invalid_outputs_rejected']+=1
        else: raise AssertionError('Invalid output accepted')
    print(json.dumps({'note':'Synthetic starter examples only; default adapter always abstains and is NOT suitable for deployment. Explicit opt-out must also be handled by independent deterministic enforcement.', 'adapter':args.adapter.name,'counts':dict(counts),'by_language':{k:dict(v) for k,v in by_lang.items()},'nonmatching_ids':misses},indent=2,ensure_ascii=False))
if __name__=='__main__':main()
