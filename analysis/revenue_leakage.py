"""Exploratory estimates as of the dataset export, not an accounting reconciliation.
Run: python3 analysis/revenue_leakage.py
"""
import sys, json, math, re, calendar
from pathlib import Path
from datetime import date, datetime, timedelta
from collections import Counter, defaultdict
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'examples'))
from load_data import load_csv, parse_french_number, parse_lyon_duration_minutes
ASOF=date(2026,12,1)
def num(x): return parse_french_number(x) or 0
def dt(x):
 if not x:return None
 for fmt in ('%Y-%m-%d','%d/%m/%Y','%d/%m/%y'):
  try:return datetime.strptime(x.split(' ')[0].split('T')[0],fmt).date()
  except ValueError:pass
 return None
def total(rs,k):return round(sum(r[k] for r in rs),2)
contracts=load_csv('contrats/contrats_maintenance.csv'); cm={r['contrat_id']:r for r in contracts}
byclient=defaultdict(list)
for r in contracts:byclient[r['client_ref']].append(r)
equipment={r['equipement_id']:r for r in load_csv('parc/parc_equipements.csv')}
catalog={r['ref']:r for r in load_csv('stock/catalogue_pieces.csv')}
parts=defaultdict(list)
for r in load_csv('interventions/pieces_utilisees.csv'):parts[r['intervention_id']].append((r['ref_piece'],num(r['quantite'])))
visits=[]
for r in load_csv('interventions/interventions_idf.csv'):
 visits.append(dict(id=r['intervention_id'],branch='Paris',date=dt(r['debut_intervention']),client=r['client_ref'],eq=r['equipement_id'],contract=r['contrat_id'],kind=r['type'],status=r['statut'],minutes=num(r['duree_sur_site_min']),travel=num(r['trajet_min']),notes=r['compte_rendu'],parent=r['intervention_origine']))
kindmap={'DEP':'depannage','RETOUR':'revisite','PREV':'preventive','CTRL FLUIDE':'controle_etancheite','INSTAL':'installation','VISITE':'visite_devis'}
for r in load_csv('interventions/interventions_lyon.csv'):
 visits.append(dict(id=r['N° bon'],branch='Lyon',date=dt(r['Date interv']),client=r['Code client'],eq=r['Matériel'],contract='',kind=kindmap.get(r['Type'],r['Type']),status={'TERMINEE':'terminee','CLIENT ABSENT':'client_absent','ANNULEE':'annulee'}.get(r['Etat'],r['Etat']),minutes=parse_lyon_duration_minutes(r['Durée']) or 0,travel=None,notes=r['Observations'],parent=''))
invoices=[]
for r in load_csv('finance/factures_idf_sage.csv'):
 invoices.append(dict(id=r['numero'],branch='Paris',date=dt(r['date_facture']),client=r['client_ref'],visit=r['intervention_id'],kind=r['nature'].lower(),ht=num(r['montant_ht']),ttc=num(r['montant_ttc']),due=dt(r['date_echeance']),paid=dt(r['date_reglement'])))
for r in load_csv('finance/factures_lyon_ebp.csv'):
 invoices.append(dict(id=r['N° pièce'],branch='Lyon',date=dt(r['Date']),client=r['Code client'],visit=r['Réf. bon'],kind=r['Nature'].lower(),ht=num(r['Total HT']),ttc=num(r['Total TTC']),due=dt(r['Echéance']),paid=dt(r['Réglée le'])))
invbyvisit=defaultdict(list)
for r in invoices:
 if r['visit']:invbyvisit[r['visit']].append(r)
def active(c,d):return dt(c['date_debut'])<=d and (not dt(c['date_fin']) or dt(c['date_fin'])>=d)
def coverage(v):
 e=equipment.get(v['eq'])
 if e:
  c=cm.get(e['contrat_id'])
  return (c if c and active(c,v['date']) else None),'equipment'
 c=cm.get(v['contract'])
 if c and active(c,v['date']):return c,'visit_contract'
 # Absence of a contract reference is NOT proof of no coverage for free-text equipment.
 return None,'unknown_equipment'
priced=[]
for v in visits:
 if not v['date'] or v['status']=='annulee' or v['kind'] not in ('depannage','revisite','preventive','controle_etancheite'):continue
 c,source=coverage(v);v.update(coverage_source=source,tier=c['formule'] if c else None)
 if source=='unknown_equipment':continue
 trip,rate,leak=(79,92,145) if v['branch']=='Paris' else (69,86,135)
 p=sum(num(catalog[p]['prix_vente_ht'])*q for p,q in parts[v['id']] if p in catalog)
 labor=max(1,math.ceil(v['minutes']/30)/2)*rate
 if v['status']=='client_absent':expected=0 if c else trip
 elif v['kind']=='controle_etancheite':expected=0 if c else leak
 elif v['kind']=='preventive':continue # no defensible non-contract maintenance rate
 else:
  expected=(trip if not c and v['kind']!='revisite' else 0)+(labor if (not c or (c['formule']=='Essentiel' and v['kind']!='revisite')) else 0)+(p if not c or c['formule']!='Premium' else 0)
 v.update(expected=round(expected,2),billed=sum(r['ht'] for r in invbyvisit[v['id']]),linked=bool(invbyvisit[v['id']]))
 priced.append(v)
report={'as_of':str(ASOF),'window':'2024-12-01 through 2026-11-30; 2026 is Jan-Nov only','method_notes':['HT = excluding VAT; TTC = including VAT.','Coverage uses equipment contract and visit date, then explicit visit contract. Unknown equipment coverage excluded.','Expected price uses documented rules, logged parts only, no untracked on-call surcharge.','Missing invoice links are candidate gaps; unlinked invoices may explain some.','Repeat labor valued at billing rate is capacity, not payroll savings.']}
report['accounts']=dict(revenue_2024=12210000,revenue_2025=13080000,revenue_2026_forecast=14150000,net_2026_forecast=-660000,receivables_nov2026_ttc=3470000)
for branch in ('Paris','Lyon'):
 ps=[v for v in priced if v['branch']==branch and v['date'].year==2026]
 missing=[v for v in ps if not v['linked'] and v['expected']>0 and (ASOF-v['date']).days>42]
 recent=[v for v in ps if not v['linked'] and v['expected']>0 and (ASOF-v['date']).days<=42]
 linked=[v for v in ps if v['linked']]
 ul=[r for r in invoices if r['branch']==branch and r['date'] and r['date'].year==2026 and r['kind']=='intervention' and not r['visit']]
 # Conservative reserve: every unlinked service invoice for that customer in 2026 can offset a candidate gap.
 reserves=defaultdict(float)
 for r in ul:reserves[r['client']]+=max(0,r['ht'])
 gaps=defaultdict(float)
 for v in missing:gaps[v['client']]+=v['expected']
 overdue=[r for r in invoices if r['branch']==branch and r['date'] and r['date']<=ASOF and r['due'] and r['due']<ASOF and (not r['paid'] or r['paid']>ASOF)]
 reps=[v for v in visits if v['branch']==branch and v['date'] and v['date'].year==2026 and v['kind']=='revisite' and v['status']=='terminee']
 report[branch]={'priced_2026_visits':len(ps),'missing_link_over42_days':{'count':len(missing),'expected_ht':total(missing,'expected'),'after_customer_unlinked_invoice_reserve_ht':round(sum(max(0,g-reserves[c]) for c,g in gaps.items()),2)},'missing_link_within42_days':{'count':len(recent),'expected_ht':total(recent,'expected')},'unlinked_2026_service_invoices':{'count':len(ul),'ht':total(ul,'ht')},'linked_price_differences':{'under_ht':round(sum(max(0,v['expected']-v['billed']) for v in linked),2),'over_ht':round(sum(max(0,v['billed']-v['expected']) for v in linked),2)},'overdue_at_export':{'count':len(overdue),'ttc':total(overdue,'ttc')},'repeat_visits_2026':{'count':len(reps),'onsite_hours':round(sum(v['minutes'] for v in reps)/60,1),'recorded_travel_hours':round(sum(v['travel'] or 0 for v in reps)/60,1)},'missing_invoice_examples':[{k:v[k] for k in ('id','date','client','eq','tier','expected')} for v in sorted(missing,key=lambda x:x['expected'],reverse=True)[:5]]}
expired=[r for r in contracts if r['statut']=='échu non renouvelé']
report['nonrenewed_contracts']={'count':len(expired),'annual_price_ht':round(sum(num(r['prix_annuel_ht']) for r in expired),2),'expired_in_2026':sum(bool(dt(r['date_fin']) and dt(r['date_fin']).year==2026) for r in expired),'by_tier':dict(Counter(r['formule'] for r in expired)),'note':'Annual contract value at risk; not guaranteed recoverable, incremental profit, or proof renewal was accidentally missed.'}
# Warranty on formally logged parts only. Equipment brand/date, eligible catalog family, months from commissioning.
vm={v['id']:v for v in visits}; claims=load_csv('stock/garanties_constructeur.csv');claimed={(r['intervention_id'],r['ref_piece']) for r in claims}
months={'Polarys':24,'Glacéo':24,'Vulcane':24,'Frigonord':12,'Thermaline':12,'Inoxa':12,'Kalda':12}
excluded={'FLUID','FILTR','JOINT','SONDE','THERM','CONTA','CONDO'}
w=[]
for vid,ps in parts.items():
 v=vm.get(vid)
 if not v or not v['date'] or v['date'].year!=2026 or v['status']!='terminee':continue
 e=equipment.get(v['eq'])
 if not e or e['marque'] not in months:continue
 start=dt(e['date_mise_en_service'])
 if not start:continue
 n=months[e['marque']];yy=start.year+(start.month-1+n)//12;mm=(start.month-1+n)%12+1
 end=date(yy,mm,min(start.day,calendar.monthrange(yy,mm)[1]))
 if not start<=v['date']<=end:continue
 eligible=[(p,q) for p,q in ps if p in catalog and catalog[p]['famille'] not in excluded and catalog[p]['marque']==e['marque'] and (vid,p) not in claimed]
 if eligible:w.append({'visit':vid,'date':v['date'],'amount':sum(num(catalog[p]['prix_achat_ht'])*q for p,q in eligible)+65})
report['unclaimed_warranty_candidates_2026']={'visits':len(w),'purchase_plus_labor_ht':total(w,'amount'),'still_within60_days_ht':round(sum(r['amount'] for r in w if (ASOF-r['date']).days<=60),2),'note':'Logged parts, matching machine/part manufacturer, nonconsumables, in warranty. Subject to manufacturer validation; excludes parts only mentioned in notes.'}
quotes=load_csv('commerce/devis.csv')
openq=[r for r in quotes if r['statut'] in ('en_attente','a_envoyer')]
report['open_quotes']={'count':len(openq),'face_value_ht':round(sum(num(r['montant_ht']) for r in openq),2),'note':'Pipeline, not lost revenue; acceptance probability and delivery costs not deducted.'}
report['coverage_exclusions_2026']=dict(Counter(v['branch'] for v in visits if v['date'] and v['date'].year==2026 and v.get('coverage_source')=='unknown_equipment'))
# A part mentioned in a diagnosis is not necessarily installed. Only count explicit
# replacement language, exclude order/unavailable language, and assume quantity one.
priced_by_id={v['id']:v for v in priced}
inferred=[]
for v in visits:
 if v['branch']!='Lyon' or not v['date'] or v['date'].year!=2026 or v['status']!='terminee':continue
 s=v['notes'].lower()
 if not re.search(r'remplac|chang[éee]|\bpos[ée]',s) or re.search(r'commander|besoin|pas en stock|pas dans|non dispo|à remplacer|a remplacer',s):continue
 refs=[p for p in set(re.findall(r'[A-Z][A-Z0-9]+-[A-Z0-9]+-\d+',v['notes'].upper())) if p in catalog and p not in {x[0] for x in parts[v['id']]}]
 if refs:inferred.append((v,sum(num(catalog[p]['prix_vente_ht']) for p in refs)))
known=[(priced_by_id[v['id']],amount) for v,amount in inferred if v['id'] in priced_by_id and priced_by_id[v['id']]['tier']!='Premium']
report['lyon_unlogged_replacement_parts_2026']={'visits':len(inferred),'catalog_sale_value_ht_qty1':round(sum(amount for v,amount in inferred),2),'known_billable_coverage_visits':len(known),'known_billable_parts_sale_value_ht':round(sum(amount for v,amount in known),2),'linked_invoice_shortfall_with_inferred_parts_ht':round(sum(max(0,v['expected']+amount-v['billed']) for v,amount in known if v['linked']),2),'note':'Text-based candidates, quantity one; requires human verification. Do not add to missing-invoice totals without deduplication.'}
report['quotes_2026_sent']={}
sent2026=[r for r in quotes if dt(r['date_envoi']) and dt(r['date_envoi']).year==2026]
report['quotes_2026_sent'].update(count=len(sent2026),face_value_ht=round(sum(num(r['montant_ht']) for r in sent2026),2),accepted_count=sum(r['statut']=='accepte' for r in sent2026),accepted_face_value_ht=round(sum(num(r['montant_ht']) for r in sent2026 if r['statut']=='accepte'),2))
report['quote_speed_association_full_history']=[]
for label,low,hi in [('0–2 days',0,2),('3–6 days',3,6),('7+ days',7,10000)]:
 rs=[r for r in quotes if dt(r['date_envoi']) and dt(r['date_demande']) and low<=(dt(r['date_envoi'])-dt(r['date_demande'])).days<=hi and r['statut'] in ('accepte','refuse','sans_reponse')]
 report['quote_speed_association_full_history'].append({'delay':label,'count':len(rs),'accepted':sum(r['statut']=='accepte' for r in rs),'acceptance_pct':round(100*sum(r['statut']=='accepte' for r in rs)/len(rs),1)})
report['quote_speed_caveat']='Observational association, not causal. Quote size, work type, age, branch and customer mix may explain differences; not a forecast of uplift.'
print(json.dumps(report,indent=2,ensure_ascii=False,default=str))
