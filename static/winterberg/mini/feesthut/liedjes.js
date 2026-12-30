// De liedjes. Deze acht zijn oude Duitse volks- en kerstliedjes waarvan tekst en melodie rechtenvrij zijn; de begeleiding maakt muziek.js zelf.
// regels: [tekst met - tussen lettergrepen, noten]. Een noot is naam:tellen (zonder getal = 1 tel), r = rust, a+b = twee noten op één lettergreep.
// maat = tellen per maat, op = tellen vóór de eerste maat, akk = akkoord per maat (C/G = halverwege wisselen), bpm = tempo.
window.FH=window.FH||{};
FH.LIEDJES=[
 {id:'entchen',titel:'Alle meine Entchen',maat:4,bpm:138,akk:'C C F C F C G C G C',regels:[
  ['Al-le mei-ne Ent-chen','C4 D4 E4 F4 G4:2 G4:2'],['schwim-men auf dem See,','A4 A4 A4 A4 G4:4'],['schwim-men auf dem See,','A4 A4 A4 A4 G4:4'],['Köpf-chen in das Was-ser,','F4 F4 F4 F4 E4:2 E4:2'],['Schwänz-chen in die Höh.','D4 D4 D4 D4 C4:4']]},
 {id:'haenschen',titel:'Hänschen klein',maat:4,bpm:144,akk:'C G C C C G C C G G C C C G C C',regels:[
  ['Häns-chen klein ging al-lein','G4 E4 E4:2 F4 D4 D4:2'],['in die wei-te Welt hin-ein.','C4 D4 E4 F4 G4 G4 G4:2'],['Stock und Hut steht ihm gut,','G4 E4 E4:2 F4 D4 D4:2'],['ist gar wohl-ge-mut.','C4 E4 G4 G4 C4:4'],['A-ber Mut-ter wei-net sehr,','D4 D4 D4 D4 D4 E4 F4:2'],['hat ja nun kein Häns-chen mehr.','E4 E4 E4 E4 E4 F4 G4:2'],['Da be-sinnt sich das Kind,','G4 E4 E4:2 F4 D4 D4:2'],['läuft nach Haus ge-schwind.','C4 E4 G4 G4 C4:4']]},
 {id:'tannenbaum',titel:'O Tannenbaum',maat:3,op:.5,bpm:104,akk:'F F C F F C C F F F C F',regels:[
  ['O Tan-nen-baum, o Tan-nen-baum,','C4:.5 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5'],['wie grün sind dei-ne Blät-ter!','A4:.5 G4:.5 A4:.5 Bb4 E4 G4 F4 r:.5'],['Du grünst nicht nur zur Som-mer-zeit,','C5:.5 C5:.75 A4:.25 D5:1.5 C5:.5 C5:.75 Bb4:.25 Bb4:1.5'],['nein, auch im Win-ter, wenn es schneit.','Bb4:.5 Bb4:.75 G4:.25 C5:1.5 Bb4:.5 Bb4:.75 A4:.25 A4:1.5'],['O Tan-nen-baum, o Tan-nen-baum,','C4:.5 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5'],['wie grün sind dei-ne Blät-ter!','A4:.5 G4:.5 A4:.5 Bb4 E4 G4 F4 r:.5']]},
 {id:'stillenacht',titel:'Stille Nacht',maat:3,bpm:126,akk:'C C C C G G C C F F C C F F C C G G C C C G C C',regels:[
  ['Stil-le Nacht, hei-li-ge Nacht,','G4:1.5+A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3'],['al-les schläft, ein-sam wacht','D5:2 D5 B4:3 C5:2 C5 G4:3'],['nur das trau-te, hoch-hei-li-ge Paar.','A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3'],['Hol-der Kna-be im lo-cki-gen Haar,','A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3'],['schlaf in himm-li-scher Ruh,','D5:2 D5 F5:1.5 D5:.5 B4 C5:3+E5:3'],['schlaf in himm-li-scher Ruh.','C5+G4 E4 G4:1.5 F4:.5 D4 C4:6']]},
 {id:'jakob',titel:'Bruder Jakob',maat:4,bpm:126,akk:'C C C C C C C C',regels:[
  ['Bru-der Ja-kob, Bru-der Ja-kob,','C4 D4 E4 C4 C4 D4 E4 C4'],['schläfst du noch? Schläfst du noch?','E4 F4 G4:2 E4 F4 G4:2'],['Hörst du nicht die Glo-cken? Hörst du nicht die Glo-cken?','G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4'],['Ding, dang, dong, ding, dang, dong.','C4 G3 C4:2 C4 G3 C4:2']]},
 {id:'weihnachtsmann',titel:'Morgen kommt der Weihnachtsmann',maat:4,bpm:132,akk:'C F/C F/C G/C C/G C/G C/G C/G C F/C F/C G/C',regels:[
  ['Mor-gen kommt der Weih-nachts-mann,','C4 C4 G4 G4 A4 A4 G4:2'],['kommt mit sei-nen Ga-ben.','F4 F4 E4 E4 D4:2 C4:2'],['Trom-mel, Pfei-fe und Ge-wehr,','G4 G4 F4 F4 E4 E4 D4:2'],['Fahn und Sä-bel und noch mehr,','G4 G4 F4 F4 E4 E4 D4:2'],['ja, ein gan-zes Krie-ges-heer','C4 C4 G4 G4 A4 A4 G4:2'],['möcht ich ger-ne ha-ben.','F4 F4 E4 E4 D4:2 C4:2']]},
 {id:'kinderlein',titel:'Ihr Kinderlein, kommet',maat:4,op:1,bpm:152,akk:'C C G C C C G C G G C F C C G C',regels:[
  ['Ihr Kin-der-lein, kom-met, o kom-met doch all,','G4 G4:2 E4 G4 G4:2 E4 G4 F4:2 D4 F4 E4:3'],['zur Krip-pe her kom-met in Beth-le-hems Stall,','G4 G4:2 E4 G4 G4:2 E4 G4 F4:2 D4 F4 E4:3'],['und seht, was in die-ser hoch-hei-li-gen Nacht','E4 D4:2 D4 D4 F4:2 F4 F4 E4:2 E4 E4 A4:3'],['der Va-ter im Him-mel für Freu-de uns macht.','A4 G4:2 G4 G4 C5:2 G4 E4 G4:2 F4 D4 C4:3']]},
 {id:'voegel',titel:'Alle Vögel sind schon da',maat:4,bpm:120,akk:'C F/C F/C G/C C/G C/G C/G C/G C F/C F/C G/C',regels:[
  ['Al-le Vö-gel sind schon da,','C4:1.5 E4:.5 G4 C5 A4 C5:.5+A4:.5 G4:2'],['al-le Vö-gel, al-le.','F4:1.5 G4:.5 E4 C4 D4:2 C4:2'],['Welch ein Sin-gen, Mu-si-ziern,','G4 G4 F4 F4 E4 G4:.5+E4:.5 D4:2'],['Pfei-fen, Zwit-schern, Ti-ri-liern!','G4 G4 F4 F4 E4 G4:.5+E4:.5 D4:2'],['Früh-ling will nun ein-mar-schiern,','C4:1.5 E4:.5 G4 C5 A4 C5:.5+A4:.5 G4:2'],['kommt mit Sang und Schal-le.','F4:1.5 G4:.5 E4 C4 D4:2 C4:2']]}
];
(function(){const N={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
FH.midi=n=>{const m=/^([A-G])(b|#)?(\d)$/.exec(n);return N[m[1]]+(m[2]==='b'?-1:m[2]?1:0)+12*(+m[3]+1)};
// Rekent een liedje om naar seconden. Eerst één maat aftellen.
FH.partituur=function(l){const T=60/l.bpm,op=l.op||0,aftel=l.maat;let b=aftel+(op?l.maat-op:0);const start=b-0;const noten=[],regels=[];
 for(const [tekst,rij] of l.regels){const syl=[];tekst.split(' ').forEach(w=>w.split('-').forEach((s,i,a)=>syl.push({t:s,eind:i===a.length-1})));let k=0;const R={tekst:tekst.replace(/-/g,''),syl:[],van:b*T};
  for(const tok of rij.split(' ')){const van=b;let rust=false;for(const q of tok.split('+')){const [n,d='1']=q.split(':');if(n==='r')rust=true;else noten.push({van:b*T,tot:(b+ +d)*T,m:FH.midi(n),beat:b,d:+d});b+= +d}if(!rust){const s=syl[k++];if(!s)throw Error('te veel noten: '+tekst);R.syl.push({...s,van:van*T,tot:b*T})}}
  if(k!==syl.length)throw Error('te weinig noten: '+tekst);R.tot=b*T;regels.push(R)}
 return {T,noten,regels,start:start*T,eind:b*T,duur:b*T+1.2,maat:l.maat,akk:l.akk.split(' ').map(x=>x.split('/')),eersteMaat:start+(op||0),beats:b}};
})();
