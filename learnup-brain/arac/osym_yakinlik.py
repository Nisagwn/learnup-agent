"""ÖSYM YAKINLIK ÖLÇERİ (ilk sürüm): soruların uzunluk, cümle, hikâye ve öncül oranlarını gerçek ÖSYM
sorularıyla karşılaştırır; ayrıca bir sınıflandırıcı ikisini ne kadar ayırt edebiliyor, ona bakar.
Biçimi ölçer, sorunun doğruluğunu ya da iyi kurulduğunu ÖLÇMEZ. Çıkmış sorular PDF metni olduğu için
metin bozuklukları ayırt etmeyi kolaylaştırır: AUC olduğundan yüksek çıkar.
Çalıştır (learnup-brain içinde): python3 arac/osym_yakinlik.py   gerekli: scikit-learn"""
import json,re,statistics as st,collections,random
O=json.load(open('data/sorular.json'));K=json.load(open('data/kalip-sorulari.json'));B=json.load(open('data/baslangic-sorulari.json'))
osym=[dict(d=x['subject'],s=x['sinav'],q=x['question_text'],o=list(x['options'].values()),k=x['konu'],sek=x['sekilli']) for x in O]
kal=[dict(d=x['ders'],q=x['soru'],o=list(x['siklar'].values())) for x in K]
bas=[dict(d=x['ders'],q=x['soru'],o=list(x['siklar'].values())) for x in B]
print('ÖSYM TYT/AYT',collections.Counter(x['s'] for x in osym),'şekilli %',round(100*sum(x['sek'] for x in osym)/len(osym)))
def duz(t):
    t=re.sub(r'\\d?frac\{([^{}]*)\}\{([^{}]*)\}',r'\1 \2',t);t=re.sub(r'\\text\{([^{}]*)\}',r'\1',t);t=re.sub(r'\\(cdot|qquad|sqrt|le|ge|circ|Omega|left|right|,|\s)',' ',t);return re.sub(r'\s+',' ',re.sub(r'[${}\\^_]',' ',t)).strip()
def oz(x):
    t=duz(x['q']);w=t.split()
    return dict(kelime=len(w),cumle=max(1,len(re.findall(r'[.?!:](?:\s|$)',t))),sayi=len(re.findall(r'\d+',t)),hikaye=bool(re.search(r"\b(Ali|Ayşe|[A-ZÇĞİÖŞÜ][a-zçğıöşü]+['’](n|y|d)|öğretmen|öğrenci|mağaza|market|arkadaş|okul|firma|şirket|oyun|kişi|araç|tasarla|satıcı|müze|kutu|kart|bahçe|otobüs|sınıf)",t)),oncul=bool(re.search(r'\bI\.\s.*\bII\.',t)),buna='Buna göre' in t,olumsuz=bool(re.search(r'değildir\?|yanlıştır\?|söylenemez\?|olamaz\?|çıkarılamaz\?',t)))
def tab(ad,l):
    f=[oz(x) for x in l]
    print(f"{ad:28} n={len(f):4} kelime med {st.median(a['kelime'] for a in f):5} (ç1-ç3 {st.quantiles([a['kelime'] for a in f],n=4)[0]:.0f}-{st.quantiles([a['kelime'] for a in f],n=4)[2]:.0f}) cümle {st.mean(a['cumle'] for a in f):.1f} sayı {st.mean(a['sayi'] for a in f):.1f} hikâye %{100*st.mean(a['hikaye'] for a in f):.0f} öncül %{100*st.mean(a['oncul'] for a in f):.0f} BunaGöre %{100*st.mean(a['buna'] for a in f):.0f} olumsuz %{100*st.mean(a['olumsuz'] for a in f):.0f}")
for d in ['Matematik','Fizik','Kimya']:
    tab('ÖSYM TYT '+d,[x for x in osym if x['d']==d and x['s']=='TYT']);tab('kalıp '+d,[x for x in kal if x['d']==d]);tab('ilk 93 '+d,[x for x in bas if x['d']==d])
for d in ['Türkçe','Tarih','Coğrafya','Biyoloji','Felsefe']:
    tab('ÖSYM TYT '+d,[x for x in osym if x['d']==d and x['s']=='TYT']);tab('ilk 93 '+d,[x for x in bas if x['d']==d])
m=[x for x in osym if x['d']=='Matematik' and x['s']=='TYT']
print('TYT mat şekilli %',round(100*sum(x['sek'] for x in m)/len(m)),collections.Counter(x['k'] for x in m).most_common(14))
# ayırt edici: ÖSYM mi, bizimki mi
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_predict,GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score
def nrm(t): return re.sub(r'\d+','0',re.sub(r'[^\w\s?.,]',' ',duz(t).lower()))
M=[x for x in m if not x['sek']];random.seed(0)
X=[nrm(x['q']) for x in M]+[nrm(x['q']) for x in kal if x['d']=='Matematik'];y=[1]*len(M)+[0]*(len(X)-len(M))
g=list(range(len(M)))+[10000+hash(x['kalip'])%997 for x in K if x['ders']=='Matematik']
p=cross_val_predict(make_pipeline(TfidfVectorizer(ngram_range=(1,2),min_df=2),LogisticRegression(class_weight='balanced',max_iter=2000)),X,y,cv=GroupKFold(5),groups=g,method='predict_proba')[:,1]
print('ayırt etme (AUC, .5=ayırt edilemez):',round(roc_auc_score(y,p),3))
s=collections.defaultdict(list)
for q,v in zip([x for x in K if x['ders']=='Matematik'],p[len(M):]): s[q['kalip']].append(v)
print(sorted(((round(st.mean(v),2),k) for k,v in s.items()),reverse=True))
