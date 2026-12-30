// Speelmodus: het hele spel van start (teams, volgorde, verhaal) tot finish (schat, einduitslag), op de indeling uit de editor.
// Regels en getallen staan in regels.js; hier staan het scherm en het verloop.
// Play.open({getLayout, ref, imgUrl, stage}) — stage = the element that holds the Preview3D canvas.
(function(){
const TEAMS=[{n:'Kahler Asten',c:'#4f8f86',f:'kahlerasten'},{n:'Bremberg',c:'#8fb4d8',f:'bremberg'},{n:'Sürenberg',c:'#c98a3a',f:'surenberg'},{n:'Poppenberg',c:'#a8242b',f:'poppenberg'}];
const G=window.Regels;
const HUTVRAGEN=['Wie van de familie heeft als kind het vaakst zijn arm of been gebroken?','Wat is het lievelingsgerecht van oma?','Wie van de familie heeft de meeste landen bezocht?','Wie zong er vroeger in een koor of bandje?','Welk huisdier had opa als kind?','Wie van de neven en nichten is het langst wakker gebleven op oudejaarsavond?','Wie van de familie kan het best skiën?','Welk beroep wilde mama als kind worden?'];
// voorbeeldvragen over een speler uit het team dat aan de beurt is; {n} = de naam
const SPELERVRAGEN=['Wat is het lievelingsgerecht van {n}?','Welk beroep wilde {n} als kind worden?','In hoeveel landen is {n} geweest?','Welk huisdier had {n} vroeger het liefst?','Wat was de mooiste vakantie van {n}?','Welk liedje zingt {n} altijd mee?','Waar is {n} stiekem bang voor?','Wat is het verborgen talent van {n}?'];
const TNAME={start:'Start',skihut:'Skihut',rad:'Rad-tegel',kans_groen:'Kans groen',kans_goud:'Kans goud',dal:'Dalstation',speciaal:'Speciale locatie',loot:'Lootbox',bus:'Bushalte',lokaas:'Kappe',schat:'Schat',graaf:'Graafplek'};
const TACT={skihut:'Hier wacht een personen-opdracht.',rad:'Draai aan het rad: 0, +1 of +2 munten.',kans_groen:'Draai aan het groene kansrad.',kans_goud:'Draai aan het gouden kansrad.',loot:'Jullie zijn de eersten bij deze lootbox. Er zit een boost in. Maken jullie hem open, of laten jullie hem staan?',bus:'Hier kun je volgende beurt de bus in.',dal:'Hier kun je volgende beurt de lift in.',lokaas:'Hier lijkt iets begraven…',start:'Terug in het dorp. Hier gebeurt niets.'};
const CSS=`
#play{position:fixed;inset:0;z-index:40;pointer-events:none;font:17px/1.4 "Alegreya Sans",system-ui,sans-serif;color:#f6e7c4;-webkit-user-select:none;user-select:none}
#play [hidden]{display:none!important}
#play>*{pointer-events:auto}
#play button{font:800 18px "Alegreya Sans",sans-serif;border:0;border-radius:12px;min-height:52px;padding:0 22px;cursor:pointer;background:#f6e7c4;color:#2a1a0c}
#play button:focus-visible{outline:3px solid #ffd27a;outline-offset:3px}
#play button.go{background:linear-gradient(#f0c25e,#c98a1b);color:#2a1a0c;box-shadow:0 3px 0 #7a4f0e}
#play button.ghost{background:rgba(246,231,196,.14);color:#f6e7c4;border:1px solid rgba(246,231,196,.35)}
#play .full{position:fixed;inset:0;display:grid;place-items:center;background:radial-gradient(120% 90% at 50% 20%,color-mix(in oklab,var(--team,#4f8f86) 55%,#0a1224) 0%,#0a1224 75%)}
#play .hand{display:grid;justify-items:center;gap:16px;text-align:center;padding:24px}
#play .pennant{width:110px;height:138px;background:#a8242b;clip-path:polygon(0 0,100% 0,100% 78%,50% 100%,0 78%);display:grid;place-items:center;box-shadow:inset 0 0 0 4px #e2ad4c}
#play .pennant b{font:800 50px "Alegreya SC",serif;color:#e2ad4c;margin-top:-14px}
#play .hand small{letter-spacing:.14em;text-transform:uppercase;opacity:.75;font-weight:700}
#play .hand h1{font:800 clamp(38px,7vw,72px)/1 "Alegreya SC",serif;margin:0;text-shadow:0 3px 0 rgba(0,0,0,.35)}
#play .hand p{margin:0;font-size:19px;opacity:.85;max-width:32ch}
#play .big{min-height:74px!important;font-size:25px!important;padding:0 50px!important;border-radius:18px!important}
#play .teams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;width:min(560px,90vw)}
#play .teams button{min-height:64px;font-size:20px;display:flex;align-items:center;gap:12px;justify-content:center}
#play .teams i{width:16px;height:22px;clip-path:polygon(0 0,100% 0,100% 75%,50% 100%,0 75%)}
#play .hud{position:fixed}
#play .top{left:14px;top:12px;right:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;pointer-events:none}
#play .top>*{pointer-events:auto}
#play .chip{display:flex;align-items:center;gap:10px;background:rgba(42,26,12,.88);border:2px solid rgba(226,173,76,.55);border-radius:14px;padding:8px 14px;font-weight:800}
#play .chip .dot{width:16px;height:22px;background:#a8242b;clip-path:polygon(0 0,100% 0,100% 75%,50% 100%,0 75%)}
#play .coin{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe29a,#d39a2c 60%,#8a5d12);color:#5a3a06;font:800 15px "Alegreya SC",serif;box-shadow:0 2px 0 #5a3a06}
#play .top .stop{margin-left:auto;min-height:44px;font-size:16px;background:rgba(42,26,12,.9)!important;border:2px solid rgba(226,173,76,.55)!important}
#play .hint{left:50%;top:70px;transform:translateX(-50%);background:rgba(10,18,36,.8);padding:8px 16px;border-radius:12px;font-size:16px;white-space:nowrap}
#play .hand-cards{left:16px;bottom:14px;display:flex;align-items:flex-end;gap:0}
#play .hand-cards button{padding:0!important;min-height:0;background:none!important;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.5);transition:transform .15s;margin-right:-22px}
#play .hand-cards button:hover,#play .hand-cards button:focus-visible{transform:translateY(-10px)}
#play .hand-cards img{display:block;border-radius:8px;border:2px solid #e2ad4c}
#play .hand-cards .sec img{width:114px;height:160px;object-fit:cover}
#play .hand-cards .skl img{width:196px;height:123px;object-fit:cover}
#play .hand-cards .lbl{position:absolute;left:12%;width:max-content;bottom:9px;padding:2px 8px;border-radius:7px;background:rgba(20,14,8,.85);font:800 13px "Alegreya Sans";letter-spacing:.08em;text-transform:uppercase;color:#f6e7c4;text-shadow:0 1px 2px #000;text-align:center}
#play .hand-cards button{position:relative}
#play .used img{filter:grayscale(1) brightness(.6)}
#play .pick{left:calc((100vw + 262px)/2);bottom:18px;transform:translateX(-50%);width:min(600px,calc(100vw - 562px));min-width:320px;background:rgba(42,26,12,.95);border:2px solid #e2ad4c;border-radius:16px;padding:12px 14px;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center}
#play .pick h2{margin:0;font:800 21px "Alegreya SC",serif}
#play .pick .meta{font-size:15px;opacity:.9}
#play .pick .btns{grid-column:2;grid-row:1/3;display:flex;gap:8px}
#play .card{left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,92vw);background:rgba(42,26,12,.96);border:3px solid #e2ad4c;border-radius:18px;padding:22px;text-align:center;display:grid;gap:10px;justify-items:center}
#play .card h2{margin:0;font:800 30px "Alegreya SC",serif}
#play .card p{margin:0;opacity:.9}
#play .viewer{position:fixed;inset:0;display:grid;place-items:center;background:rgba(5,10,20,.78);backdrop-filter:blur(4px);padding:20px}
#play .viewer figure{margin:0;display:grid;gap:14px;justify-items:center;max-height:100%}
#play .viewer img{max-width:min(94vw,1200px);max-height:80vh;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#play .viewer figcaption{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
#play .viewer .row{display:flex;gap:10px}
#play .sb{gap:12px;font-weight:700;font-size:15px}
#play .sb span{display:flex;align-items:center;gap:5px;opacity:.75}#play .sb span.me{opacity:1}
#play .sb i{width:11px;height:15px;clip-path:polygon(0 0,100% 0,100% 75%,50% 100%,0 75%)}
#play .badge{background:linear-gradient(#f0c25e,#c98a1b);color:#2a1a0c;border-radius:9px;padding:2px 9px;font-size:14px;font-weight:800}
#play .cbump{animation:cb .6s}@keyframes cb{30%{transform:scale(1.25)}}
#play .fly{position:fixed;font:800 30px "Alegreya SC",serif;color:#ffe29a;text-shadow:0 2px 0 #5a3a06,0 0 12px #000;pointer-events:none;animation:fly 1.4s forwards;z-index:70}
#play .fly.neg{color:#ff9a8a}
@keyframes fly{0%{opacity:0;transform:translateY(10px)}15%{opacity:1}100%{opacity:0;transform:translateY(-60px)}}
#play .card .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
#play .card .res{font-weight:800;color:#ffe29a}
#play .card .q{font:700 21px/1.3 "Alegreya Sans";background:rgba(246,231,196,.1);border-radius:12px;padding:12px 14px;opacity:1}
#play .card .ph{font-size:14px;opacity:.65;font-style:italic}
#play .skip{left:50%;top:118px;transform:translateX(-50%);min-height:44px!important;font-size:16px!important;background:rgba(42,26,12,.92)!important;border:2px solid rgba(226,173,76,.6)!important}
#play .choice{position:fixed;inset:0;display:grid;place-items:center;background:rgba(5,10,20,.8);backdrop-filter:blur(4px);padding:20px;z-index:2}
#play .choice>div{display:grid;gap:14px;justify-items:center;text-align:center;max-width:min(960px,96vw)}
#play .choice h2{margin:0;font:800 32px "Alegreya SC",serif}
#play .choice p{margin:0;opacity:.9;max-width:56ch}
#play .opts{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;align-items:center}
#play .opts button{display:grid;gap:8px;justify-items:center;background:rgba(42,26,12,.92)!important;color:#f6e7c4!important;border:2px solid rgba(226,173,76,.55)!important;padding:10px!important;min-height:0!important}
#play .opts button:hover,#play .opts button:focus-visible{border-color:#ffd27a!important;transform:translateY(-4px)}
#play .opts img{width:min(28vw,310px);height:auto;border-radius:10px}
#play .opts img.wide{width:min(43vw,480px)}#play .opts:has(>:nth-child(3)) img.wide{width:min(28vw,340px)}
#play .choice>div:has(.opts img){max-width:98vw}
#play .choice>div:has(.kgroot){max-width:98vw;gap:10px}
#play .kgroot{display:flex;gap:3vw;justify-content:center}
#play .kgroot img{display:block;width:auto;height:auto;max-height:66vh;max-width:min(43vw,560px);border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.6)}
#play .kgroot img.wide{max-width:min(90vw,1040px)}
#play .extra{left:50%;top:118px;transform:translateX(-50%);display:flex;gap:10px;flex-wrap:wrap;justify-content:center;pointer-events:none}
#play .extra button.ghost{background:rgba(42,26,12,.92)!important;border:2px solid rgba(226,173,76,.6)!important}
#play .extra button{pointer-events:auto;min-height:48px;font-size:17px}
#play .kistBtn{right:18px;bottom:172px;width:96px;min-height:96px!important;padding:6px 0!important;border-radius:18px!important;background:rgba(42,26,12,.92)!important;border:2px solid #e2ad4c!important;color:#f6e7c4!important;display:grid;justify-items:center;gap:2px}
#play .kistBtn img{width:58px;height:50px;object-fit:contain}
#play .kistBtn b{font-size:16px}
#play .choice.bob{background:linear-gradient(rgba(5,10,20,.72),rgba(5,10,20,.86)),url(spel/duel/bobbaan.jpg) center/cover}
#play .spelers{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;width:min(920px,90vw)}
#play .spelers fieldset{min-width:0;margin:0;border:2px solid var(--t);border-radius:14px;padding:0 10px 12px;background:rgba(42,26,12,.72);display:grid;gap:8px;align-content:start}#play .spelers legend{display:contents;font:800 19px "Alegreya SC",serif}
#play .spelers legend img{width:calc(100% + 20px);margin:0 -10px;height:96px;object-fit:cover;border-radius:11px 11px 0 0;display:block}#play .spelers fieldset>div{display:grid;gap:8px}
#play .spelers input{width:100%;box-sizing:border-box;min-height:48px;border-radius:10px;border:2px solid #b98f4a;background:#fbf3dd;color:#2a1a0c;font:700 18px "Alegreya Sans",system-ui,sans-serif;padding:0 12px;-webkit-user-select:text;user-select:text}#play .spelers button{min-height:44px;font-size:16px}
#play .let{min-height:1.4em;color:#ffe29a}#play .hsp{margin:0;font-weight:700;color:#ffe29a}
#play .rl{list-style:none;margin:0;padding:0;display:grid;gap:8px;width:min(560px,90vw)}#play .rl li{display:grid;grid-template-columns:44px 92px 1fr auto;gap:12px;align-items:center;border:2px solid var(--t);border-radius:12px;padding:6px 16px 6px 8px;background:rgba(42,26,12,.92);text-align:left;font:700 19px "Alegreya Sans",system-ui,sans-serif}
#play .rl li.leeg{display:block;text-align:center;padding:16px;border-color:#b98f4a}#play .rl li.ik{background:#6b4714;box-shadow:0 0 0 3px #ffd98a}#play .rl b{font:800 28px "Alegreya SC",serif;color:#ffd98a;text-align:center}#play .rl img{width:92px;height:52px;object-fit:cover;border-radius:8px;display:block}#play .rl em{font:800 26px "Alegreya SC",serif;color:#ffe29a;font-variant-numeric:tabular-nums}
#play .sc{display:grid;gap:8px;justify-items:center}#play .sc input{width:220px;min-height:72px;box-sizing:border-box;border-radius:12px;border:3px solid #b98f4a;background:#fbf3dd;color:#2a1a0c;font:800 36px "Alegreya Sans",system-ui,sans-serif;text-align:center;-webkit-user-select:text;user-select:text}#play .sc p{margin:0;min-height:1.4em;color:#ffe29a}
#play .duo{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:18px;align-items:center;width:min(860px,92vw)}
#play .duo .lk{grid-column:1/-1;display:flex;gap:12px;justify-content:center;flex-wrap:wrap}#play .duo .lk a{display:grid;place-items:center;min-height:48px;padding:0 22px;border-radius:12px;border:2px solid #ffd98a;color:#ffe29a;font:700 18px "Alegreya Sans",system-ui,sans-serif;text-decoration:none}
#play .duo figure{margin:0;border:5px solid var(--k);border-radius:16px;overflow:hidden;background:rgba(42,26,12,.95)}#play .duo img{display:block;width:100%;height:auto}
#play .duo figcaption{padding:10px;font:800 21px "Alegreya SC",serif}#play .duo figcaption small{display:block;font:700 17px "Alegreya Sans",system-ui,sans-serif;color:#ffe29a}#play .duo>b{font:800 40px "Alegreya SC",serif;color:#ffd98a}
#play .boostBtn{bottom:280px}
#play .boosts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;width:min(1040px,94vw)}
#play .boosts button{display:grid;grid-template-rows:auto auto 1fr auto;gap:8px;justify-items:center;padding:16px 12px;background:rgba(42,26,12,.95);color:#f6e7c4;border:2px solid #e2ad4c;border-radius:16px;font-weight:400}
#play .boosts button:disabled{opacity:.55;cursor:default}
#play .boosts img{width:104px;height:96px;object-fit:contain}#play .boosts b{font:800 23px/1.05 "Alegreya SC",serif;color:#ffd98a}#play .boosts span{font-size:17px;line-height:1.3}#play .boosts em{font-style:normal;font-weight:800;font-size:17px;background:linear-gradient(#f0c25e,#c98a1b);color:#2a1a0c;border-radius:10px;padding:7px 12px}
#play .boosts button:disabled em{background:rgba(246,231,196,.18);color:#f6e7c4}
@media (max-width:860px){#play .boosts{grid-template-columns:1fr 1fr}#play .boosts img{width:70px;height:60px}}
@media (max-height:640px){#play .boostBtn{bottom:172px;right:126px}}
#play .viewer{z-index:3}
#play .choice{overflow:auto;place-items:safe center center!important}
#play .full.scroll{overflow:auto;place-items:safe center center}
#play .menu{display:grid;gap:18px;justify-items:center;text-align:center;padding:28px 20px;width:min(980px,100vw);margin:auto}
#play .menu h1{font:800 clamp(34px,5.6vw,60px)/1.05 "Alegreya SC",serif;margin:0;text-shadow:0 3px 0 rgba(0,0,0,.35)}
#play .menu p{margin:0;font-size:19px;opacity:.9;max-width:56ch}
#play .col{display:grid;gap:12px;width:min(420px,88vw)}#play .col button{min-height:62px;font-size:21px}
#play .menu label{display:grid;gap:4px;text-align:left;font-weight:700;font-size:16px}
#play .menu select,#play .menu input{font:700 17px "Alegreya Sans",sans-serif;min-height:48px;border-radius:10px;border:2px solid #c9a24f;background:#f6e7c4;color:#2a1a0c;padding:0 12px;width:100%}
#play .testen{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr));gap:12px;width:100%}
#play .testen button{display:grid;gap:2px;align-content:start;text-align:left;padding:12px 16px;background:rgba(42,26,12,.88);color:#f6e7c4;border:2px solid rgba(226,173,76,.55)}
#play .testen b{font:800 21px "Alegreya SC",serif;color:#ffd98a}#play .testen span{font-weight:400;font-size:16px}
#play .rg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px;width:100%}
#play .ord{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:14px;width:100%}
#play .ord figure{margin:0;display:grid;gap:8px;justify-items:center}
#play .ord .fl{position:relative;width:100%;aspect-ratio:4/3;border-radius:12px;border:3px solid #e2ad4c;overflow:hidden;background:#2a1a0c;display:grid;place-items:center}
#play .ord .fl b{font:800 64px "Alegreya SC",serif;color:#e2ad4c}
#play .ord .fl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:onth .7s}
#play .ord figcaption{font:800 21px "Alegreya SC",serif;min-height:28px}
@keyframes onth{0%{transform:scale(1.6);filter:blur(14px) brightness(2)}100%{transform:none;filter:none}}
#play .doel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;width:100%}
#play .doel div{background:rgba(42,26,12,.88);border:2px solid rgba(226,173,76,.55);border-radius:14px;padding:14px;display:grid;gap:8px;justify-items:center;align-content:start}
#play .doel img{height:72px;object-fit:contain}#play .doel b{font:800 20px/1.1 "Alegreya SC",serif}#play .doel span{font-size:16px}
#play .nieuws{list-style:none;margin:0;padding:10px 18px;background:rgba(10,18,36,.55);border-radius:14px;font-size:17px;display:grid;gap:4px;max-width:60ch}
#play .stk{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;width:min(900px,94vw)}
#play .stk>*{min-height:170px!important;border-radius:12px!important;display:grid;place-items:center;align-content:center;gap:6px;padding:8px!important;border:2px solid rgba(226,173,76,.35);background:rgba(42,26,12,.75);font-weight:800;color:#f6e7c4}
#play .stk .leeg{opacity:.6;border-style:dashed}
#play .stk .lcd{background:#0f2a1f!important;border:3px solid #e2ad4c!important;color:#bff5c4!important}
#play .stk .lcd b{white-space:nowrap;letter-spacing:-.05em;font:800 clamp(20px,2.5vw,30px)/1.6 ui-monospace,Menlo,monospace}
#play .stk img{width:100%;max-height:150px;object-fit:contain;border-radius:6px}
#play .stk.groot img{max-height:50vh}#play .stk.groot .lcd b{font-size:60px}#play .stk.groot .lcd{font-size:22px;min-height:260px!important}
#play .vl{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}#play .vl button{min-width:92px;min-height:66px;font-size:24px}
#play .rank{display:grid;gap:8px;width:min(720px,92vw)}
#play .rank div{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:14px;align-items:center;text-align:left;background:rgba(42,26,12,.88);border-left:8px solid var(--t);border-radius:12px;padding:10px 16px;font-size:18px}
#play .rank b{font:800 25px "Alegreya SC",serif}#play .rank small{opacity:.85;font-size:15px;display:block}
#play .win{width:190px;animation:kist 1s cubic-bezier(.3,1.6,.5,1)}@keyframes kist{0%{transform:scale(.2) rotate(-14deg);opacity:0}}
#play .conf{position:fixed;top:-20px;width:10px;height:16px;animation:val linear infinite;pointer-events:none}@keyframes val{to{transform:translateY(110vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){#play .conf,#play .win,#play .ord .fl img{animation:none}#play .conf{display:none}}
@media (max-width:1190px){#play .hint{top:122px}#play .extra,#play .skip{top:170px}}
@media (max-width:760px){#play .rg{grid-template-columns:1fr}#play .doel,#play .ord{grid-template-columns:repeat(2,minmax(0,1fr))}#play .stk{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:960px){#play .pick{left:50%;bottom:200px;width:calc(100vw - 340px)}}
@media (max-width:760px){#play .pick{width:calc(100vw - 32px)}#play .hand-cards .sec img{width:80px;height:112px}#play .hand-cards .skl img{width:130px;height:82px}}
`;
const HTML=`
<section class="full scroll" data-k="setup"><div class="menu" data-k="menu"></div></section>
<section class="full" data-k="handoff" hidden><div class="hand"><small data-k="hRound">Ronde 1</small><div class="pennant"><b data-k="hInit">K</b></div><h1 data-k="hTeam">Team</h1><p data-k="hSpelers" class="hsp" hidden></p>
 <p data-k="hText"></p><ul class="nieuws" data-k="hNieuws" hidden></ul><button class="go big" data-k="start">Start onze beurt</button></div></section>
<div class="hud top" data-k="top" hidden><div class="chip"><span class="dot"></span><span data-k="tName">Team</span></div><div class="chip" data-k="cChip"><span class="coin">€</span><b data-k="cNum">4</b>&nbsp;munten<span class="badge" data-k="turbo" hidden>Turbo</span></div><div class="chip sb" data-k="sb" aria-label="Munten per team"></div><button class="ghost stop" data-k="stop2">Pauze</button></div>
<div class="hud hint" data-k="hint" hidden>Tik op een gouden tegel, of open de GPS</div><button class="hud ghost skip" data-k="skip" hidden>Gratis stappen overslaan</button>
<div class="hud extra" data-k="extra" hidden></div>
<button class="hud kistBtn" data-k="kistBtn" hidden aria-label="Bekijk jullie schatstukken"><img src="spel/rad/i/chest.png" alt=""><b data-k="kistN">0 / 6</b></button>
<button class="hud kistBtn boostBtn" data-k="boostBtn" hidden aria-label="Bekijk de boosts"><img src="spel/rad/i/boost-extra.png" alt=""><b data-k="boostN">Boosts</b></button>
<div class="hud hand-cards" data-k="cards" hidden aria-label="Jullie kaarten"></div>
<button class="hud gpsBtn" data-k="gpsBtn" hidden aria-label="Open de GPS-kaart"><span></span><em>GPS</em></button>
<div class="hud pick" data-k="pick" hidden><h2 data-k="pName">Tegel</h2><div class="meta" data-k="pMeta"></div><div class="btns"><button class="ghost" data-k="pCancel">Andere tegel</button><button class="go" data-k="pGo">Ga!</button></div></div>
<div class="hud card" data-k="arrive" hidden><small data-k="aType" style="letter-spacing:.12em;text-transform:uppercase;opacity:.75;font-weight:800">Aangekomen</small><h2 data-k="aName">Tegel</h2><p data-k="aText"></p><div class="acts" data-k="aAct"></div><p class="res" data-k="aRes" hidden></p><button class="go" data-k="aEnd">Beurt beëindigen</button></div>
<section class="choice" data-k="choice" hidden role="dialog" aria-label="Maak een keuze"><div><h2 data-k="chT"></h2><p data-k="chP"></p><div class="opts" data-k="chO"></div></div></section>
<section class="viewer" data-k="viewer" hidden role="dialog" aria-label="Kaart bekijken"><figure><img data-k="vImg" alt=""><figcaption data-k="vCap"></figcaption><div class="row"><button class="ghost" data-k="vFlip">Achterkant</button><button class="go" data-k="vPlay" hidden>Speel deze kaart</button><button class="go" data-k="vClose">Sluiten</button></div></figure></section>
`;

let test=false; // een testspel wordt nooit bewaard
let deck=[],discard=[],pot=[],opened=new Set(),lijsten={},mode='normal',freeSteps=0;
let cfg={...G.DEFAULTS},schat=null,blocks=[],nieuws=[],klaar=false,kistMark=null,route=false; // route = het team kiest nu zijn route (dan mogen kaarten gespeeld worden)
let root,q,L,REF,P,teams,turn=0,round=1,reach=null,selTarget=null,moving=false,marks=[],saved=null,KAART=null,follow=null,gv={x:0,y:0,s:1},blink=0,opt,viewerCard=null,viewerBack=false;
const tweens=[];function tween(ms,fn){return new Promise(ok=>tweens.push({t:0,ms,fn,ok}))}
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nodeById=id=>L.nodes.find(n=>n.id===id),T=()=>teams[turn];
function show(k,v=true){q(k).hidden=!v;if(k==='kistBtn')q('boostBtn').hidden=!(v&&teams&&mode==='normal'&&(cfg.boosts==='ja'||Object.values(T().boosts).some(Boolean)))} // de boostknop loopt mee met het kistje

async function open(o){opt=o;REF=o.ref;P=window.Preview3D;K=P.K||1;M=P.M||1;PS=.62*M;await G.laadHoogte();L=Graaf.metPlekken(o.getLayout(),REF);
 if(!root){const st=document.createElement('style');st.textContent=CSS+Gps.CSS;document.head.append(st);root=document.createElement('div');root.id='play';root.innerHTML=HTML+Gps.HTML;document.body.append(root);q=k=>root.querySelector(`[data-k="${k}"]`);wire()}
 if(!window.Rad)await new Promise(ok=>{const s=document.createElement('script');s.src='spel/rad.js';s.onload=s.onerror=ok;document.head.append(s)});
 if(!KAART){try{KAART=await fetch('spel/kaarten/kaarten.json').then(r=>r.json())}catch(e){KAART={secrets:[],skills:[],achterkant:''}}}
 saved={cam:P._cam.position.clone(),tgt:P._oc.target.clone(),oc:{enablePan:P._oc.enablePan,minDistance:P._oc.minDistance,maxDistance:P._oc.maxDistance,maxPolarAngle:P._oc.maxPolarAngle}};
 document.body.classList.add('playing');await P.update(L,null);
 if(!P.hooks.includes(tick))P.hooks.push(tick);
 const cv=P.rd.domElement;if(!cv._playTap){cv._playTap=1;let down=null;cv.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);cv.addEventListener('pointerup',e=>{if(!down)return;const m=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null;if(m<8&&root&&!root.hidden)tap3d(e)})}
 await G.laadHoogte();root.hidden=false;setTimeout(()=>{Gps.basis(REF.bbox);q('gpsBtn').querySelector('span').style.backgroundImage=`url(${Gps.duim()})`},50);alles();show('setup');startMenu()}
const HUDKEYS=['setup','handoff','top','hint','skip','extra','kistBtn','cards','gpsBtn','pick','arrive','viewer','gps','choice'];
function alles(){HUDKEYS.forEach(k=>show(k,false))}
function close(){if(!root)return;root.hidden=true;document.body.classList.remove('playing');marks.forEach(m=>P.sc.remove(m));marks=[];
 ruimOp();tweens.length=0;follow=null;moving=false;
 if(saved){P._cam.position.copy(saved.cam);P._oc.target.copy(saved.tgt);Object.assign(P._oc,saved.oc);P._oc.enabled=true;P._oc.update()}opt.onClose&&opt.onClose()}
function shuffle(a,seed){let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;a=a.slice();for(let i=a.length-1;i>0;i--){const j=(r()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a}
function ruimOp(){if(teams)teams.forEach(t=>P.sc.remove(t.pawn));teams=null;reach=null;if(kistMark){P.sc.remove(kistMark);kistMark=null}foto={};if(sein){sein=null;seinKlaar=null;if(q){q('gSein').hidden=true;q('gGo').hidden=false;q('gBack').hidden=false;q('gBack').textContent='Terug'}}}
function pion(t){const p=makePawn(t.n);p.scale.setScalar(PS);P.sc.add(p);return p}
const DORP=()=>(L.nodes.find(n=>n.type==='start')||L.nodes[0]).id;
// ingang voor de host-app: window.__spelVolgorde = ['Bremberg', ...] bepaalt wie er begint. Teams die er niet in staan, komen er in willekeurige volgorde achteraan.
const vasteVolgorde=()=>!test&&Array.isArray(window.__spelVolgorde)?window.__spelVolgorde.filter(n=>TEAMS.some(t=>t.n===n)):[];
const opVolgorde=l=>{const v=vasteVolgorde(),p=t=>v.includes(t.n)?v.indexOf(t.n):99;return l.slice().sort((a,b)=>p(a)-p(b))};
async function newGame(gekozen){ruimOp();L=Graaf.metPlekken(opt.getLayout(),REF);await P.update(L,null);window.PAWN_ENV=window.PAWN_ENV||window.ASSET_ENV;
 const seed=(Date.now()%100000)+7,secs=shuffle(KAART.secrets,seed).map(c=>({...c,kind:'secret'})),skl=shuffle(KAART.skills,seed*3).map(c=>({...c,kind:'skill'}));
 const namen=leesSpelers(),volg=opVolgorde(shuffle(gekozen,seed*7+1));teams=volg.map((t,v)=>({...t,v,spelers:(namen[t.n]||[]).filter(Boolean),vraag:Math.random()*20|0,at:DORP(),coins:cfg.startmunten,turbo:false,turboNow:false,huts:new Set(),cards:[...secs.slice(v*2,v*2+2),...(skl[v]?[skl[v]]:[])],
  stuk:{},boosts:{},nu:{},punten:{hut:0,ster:0,loot:0},bezocht:new Set(),loots:0,skip:0,kater:false,gezien:false,lees:0,ev:{bus:0}}));
 for(const t of teams)t.pawn=pion(t);
 deck=secs.slice(teams.length*2);discard=[];pot=skl.slice(teams.length);opened=new Set();lijsten={};mode='normal';blocks=[];nieuws=[];klaar=false;
 schat=G.kiesSchat(L,cfg.schat,REF.bbox);const lot=G.verdeel();for(const t of teams){t.lot=cfg.verdeling==='zelfde'?lot:G.verdeel();t.hoek=Math.random()}teams.forEach(placeIdle);turn=0;round=1;laadPlaatjes()}

/* ---- bewaren: aan het begin van elke beurt, lokaal en in de database van het artifact ---- */
let DB=null,dbDoc,dbNamen=null,schrijft=false,wacht=null;
async function db(){if(DB)return DB;return DB=(async()=>{try{const d=await Promise.race([window.claude?.use?.('db'),new Promise(ok=>setTimeout(ok,6000))]);dbDoc=d?d.doc('spel/huidig'):null;dbNamen=d?d.doc('spel/spelers'):null}catch(e){dbDoc=null}return dbDoc})()}
async function schrijf(o){try{localStorage.setItem('wb-spel',JSON.stringify(o))}catch(e){}
 const d=await db();if(!d)return;if(schrijft){wacht=o;return}schrijft=true;try{await d.set({state:JSON.stringify(o),t:o.t})}catch(e){}schrijft=false;if(wacht){const w=wacht;wacht=null;schrijf(w)}}
function bewaar(){if(test)return;schrijf({v:1,t:Date.now(),klaar,cfg,L,turn,round,schat,blocks,nieuws,deck,discard,pot,lijsten,opened:[...opened],teams:teams.map(({pawn,...t})=>({...t,huts:[...t.huts],bezocht:[...t.bezocht]}))})}
async function bewaard(){let a=null,b=null;try{a=JSON.parse(localStorage.getItem('wb-spel')||'null')}catch(e){}
 const d=await db();if(d)try{const s=await Promise.race([d.get(),new Promise(ok=>setTimeout(ok,6000))]);if(s&&s.exists)b=JSON.parse(s.data().state)}catch(e){}
 const o=!a?b:!b?a:a.t>=b.t?a:b;return o&&o.v===1&&!o.klaar?o:null}
// ingang voor de host-app: laad een bewaarde stand (zelfde vorm als spel/huidig), ook midden in een lopend spel. Wat er nog bezig was, stopt.
async function laadStand(o){if(!o||o.v!==1||!Array.isArray(o.teams))throw new Error('Dit is geen bewaarde stand van het spel');o=JSON.parse(JSON.stringify(o));
 if((!root||root.hidden)&&window.__spel)await window.__spel.speel();if(!root||root.hidden)throw new Error('Het spel kon niet openen');
 tweens.length=0;follow=null;moving=false;route=false;P._oc.enabled=true;window.Rad&&Rad.stop();alles();marks.forEach(m=>P.sc.remove(m));marks=[];await hervat(o)}
async function hervat(o){test=false;ruimOp();cfg={...G.DEFAULTS,...o.cfg};L=o.L;await P.update(L,null);window.PAWN_ENV=window.PAWN_ENV||window.ASSET_ENV;({turn,round,schat,blocks,nieuws,deck,discard,pot}=o);opened=new Set(o.opened);lijsten=o.lijsten||{};mode='normal';klaar=false;
 teams=o.teams.map(t=>({boosts:{},nu:{},...t,huts:new Set(t.huts),bezocht:new Set(t.bezocht)}));teams.forEach(t=>{t.pawn=pion(t);placeIdle(t)});if(!schat.plekken||!L.nodes.some(n=>n.type==='graaf')){ // een spel van vóór de losse graafplekken
  L=Graaf.metPlekken(L,REF);await P.update(L,null);schat=G.kiesSchat(L,'?',REF.bbox)}
 teams.forEach(t=>{t.lot=t.lot||G.verdeel();t.hoek=t.hoek??Math.random();t.spelers=t.spelers||[]});laadPlaatjes();toonKist();showHandoff()}

/* ---- opstarten: menu, teams, volgorde, uitleg ---- */
function scherm(html,acties){const m=q('menu');m.innerHTML=html;const c=document.createElement('div');c.className='col';for(const [txt,cls,fn] of acties){const b=document.createElement('button');b.textContent=txt;b.className=cls;b.onclick=fn;c.append(b)}m.append(c);q('setup').scrollTop=0;c.querySelector('button')?.focus();return m}
const alsTekst=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
async function startMenu(){alles();show('setup');root.style.setProperty('--team','#4f8f86');
 const bords=opt.boards||[];
 const m=scherm(`<h1>De verloren schat van Winterberg</h1><p>In 1888 begroef een boswachter een kist met zilver, ergens tussen de bergen. Welk team graaft hem als eerste op?</p>${bords.length>1?`<label style="width:min(420px,88vw)">Bord<select id="wbBord">${bords.map(b=>`<option value="${b.id}">${alsTekst(b.naam)}</option>`).join('')}</select></label>`:''}<div class="col" data-k2="verder"></div>`,
  [['Nieuw spel','go',nieuwSpel],['Testen: spring naar een moment','ghost',testScherm],['Spelregels aanpassen','ghost',regelScherm],['Terug naar Winterberg','ghost',close]]);
 const sel=m.querySelector('#wbBord');if(sel){sel.value=opt.board();sel.onchange=async()=>{sel.disabled=true;await opt.setBoard(sel.value);L=Graaf.metPlekken(opt.getLayout(),REF);await P.update(L,null);sel.disabled=false}}
 const o=await bewaard(),v=m.querySelector('[data-k2]');if(o&&v&&v.isConnected){const b=document.createElement('button');b.className='go';b.textContent=`Verder spelen: ronde ${o.round}, team ${o.teams[o.turn].n}`;b.onclick=()=>hervat(o);v.append(b)}}
/* ---- testen: direct naar een moment in het spel, het echte spel blijft staan ---- */
const TESTS=[['begin','Eerste beurt','Kaarten bekijken en aan het rad draaien'],['skihut','Skihut','Vraag beantwoorden en schatstukken krijgen'],['rad','Gewoon rad','Je landt op een rad-tegel'],['kans_groen','Kans groen','Je landt op een groene kans-tegel'],['kans_goud','Kans goud','Je landt op een gouden kans-tegel'],['loot','Lootbox','Je landt op een dichte lootbox'],['bob','Bobbaan-duel','Een team uitdagen en de winnaar aantikken'],['kahler','Kahler Asten','Skihut, minigame en ranglijst, twee teams waren er al'],['minigame','Feesthut','Het zingspel als duel, met een link naar het spel'],['boosts','Boosts','12 munten om uit te geven en al één boost op zak'],['nul','Geen munten meer','Halverwege het spel met 0 munten: eerst aan het rad'],['zoek','Graafplekken wegstrepen','Alleen X en Z: welke plekken blijven over?'],['gps','GPS met alle hints','X, Y en Z laten één graafplek over'],['graaf','Graven','Jullie staan op de goede graafplek met alles bij je'],['mis','Mis graven','Jullie staan met een schep op de verkeerde plek'],['sein','Coördinaat gesignaleerd','De GPS vangt een Y op en streept plekken weg'],['kist','Kist zonder sleutel','Opgraven kan, openen niet. Het volgende team heeft de sleutel'],['einde','Einduitslag','Het winscherm met alle plekken']];
function testScherm(){leesRegels();const kaarten=[...KAART.skills.map(c=>[c.id,'Skill: '+c.naam]),...KAART.secrets.map(c=>[c.id,(c.soort==='sabotage'?'Sabotage: ':'Avontuur: ')+c.titel])];
 const m=scherm(`<h1>Testen</h1><p>Spring direct naar een moment. Een testspel wordt niet bewaard, een echt spel blijft gewoon staan.</p><div class="testen">${TESTS.map(([k,a,b])=>`<button data-t="${k}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>
 <label style="width:min(560px,92vw)">Of begin een beurt met een kaart naar keuze<select id="tkaart"><option value="">Kies een kaart</option>${kaarten.map(([v,n])=>`<option value="${v}">${alsTekst(n)}</option>`).join('')}</select></label>`,[['Terug','ghost',()=>startMenu()]]);
 m.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>testStart(b.dataset.t));m.querySelector('#tkaart').onchange=e=>e.target.value&&testStart('kaart',e.target.value);m.querySelector('[data-t]').focus()}
async function testStart(k,kaart){test=true;await newGame(TEAMS.map((t,i)=>({...t,i})));const t=teams[0],eerste=x=>L.nodes.find(n=>n.type===x),zet=(m,id)=>{m.at=id;placeIdle(m)};
 if(k==='begin'){showHandoff();return}
 // halverwege het spel: teams verspreid, met munten en punten; niemand is de Pistenbully, want die kun je niet saboteren
 const rad=L.nodes.filter(n=>n.type==='rad');round=4;teams.forEach((m,i)=>{m.gezien=true;m.coins=8;m.cards=m.cards.filter(c=>c.id!==kaart&&c.id!=='skill-pistenbully');m.punten={hut:3*i+2,ster:i,loot:i%2};zet(m,(rad[i*2+1]||L.nodes[i]).id)});
 if(kaart){const sk=KAART.skills.find(c=>c.id===kaart),c=sk?{...sk,kind:'skill'}:{...KAART.secrets.find(c=>c.id===kaart),kind:'secret'};deck=deck.filter(x=>x.id!==kaart);pot=pot.filter(x=>x.id!==kaart);
  t.cards=sk?[...t.cards.filter(x=>x.kind==='secret'),c]:[c,...t.cards.filter(x=>x.kind==='secret').slice(0,1),...t.cards.filter(x=>x.kind==='skill')];if(kaart==='skill-gps-tracker')Object.assign(teams[1].stuk,{x:true,foto:true})}
 if(['gps','graaf','einde'].includes(k))for(const s of G.STUKKEN)t.stuk[s]=true;
 if(k==='kist'){t.stuk={x:true,y:true,z:true,foto:true,graaf:true};teams[1].stuk={sleutel:true};zet(teams[1],schat.id)}
 if(k==='graaf'||k==='kist')zet(t,schat.id);
 if(k==='nul')t.coins=0;if(k==='zoek')t.stuk={x:true,z:true};if(k==='mis'){t.stuk={graaf:true};zet(t,schat.plekken.find(p=>p.id!==schat.id).id)}
 if(k==='einde'){round=8;openKist();return}
 if(k==='boosts'){t.coins=12;t.boosts.taxi=1}
 const land=['skihut','rad','kans_groen','kans_goud','loot','bob','kahler','minigame'].includes(k);if(land){if(k==='kahler'){const h=L.nodes.find(n=>n.type==='skihut'&&/kahler/i.test(n.name));h.spel=h.spel||'open';lijsten[h.id]=[{n:teams[1].n,score:40},{n:teams[2].n,score:65}]}zet(t,(k==='bob'?L.nodes.find(n=>G.spelVan(n)==='bobbaan'):k==='kahler'?L.nodes.find(n=>n.type==='skihut'&&/kahler/i.test(n.name)):k==='minigame'?L.nodes.find(n=>n.type==='speciaal'&&G.spelVan(n)==='feesthut')||L.nodes.find(n=>n.type==='speciaal'):eerste(k)).id)}
 alles();root.style.setProperty('--team',t.c);await startTurn();
 if(land){route=false;reach=null;drawMarks();['hint','extra','gpsBtn','kistBtn','pick'].forEach(x=>show(x,false));arrive()}
 if(k==='sein'){t.stuk={y:true};await signaal(t,'y')}if(k==='gps'||k==='zoek')openGps();if(k==='boosts')openBoosts();if(kaart)openCard(t.cards.find(c=>c.id===kaart))}
function leesRegels(){try{const o=JSON.parse(localStorage.getItem('wb-regels')||'{}');if(o.v!==2){for(const k of ['mis','schat'])delete o[k]}cfg={...G.DEFAULTS};for(const k in o)if(k in G.DEFAULTS)cfg[k]=o[k]}catch(e){cfg={...G.DEFAULTS}}}
function regelScherm(){leesRegels();
 const m=scherm(`<h1>Spelregels</h1><p>Dit zijn voorlopige waarden. Ze gelden voor het volgende nieuwe spel op dit apparaat.</p><div class="rg">${G.FORM.map(([k,lab,o])=>`<label>${lab}<select id="rg-${k}" data-r="${k}">${o.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${v}">${t}</option>`}).join('')}</select></label>`).join('')}</div>`,
  [['Klaar','go',()=>startMenu()],['Standaardwaarden terugzetten','ghost',()=>{try{localStorage.removeItem('wb-regels')}catch(e){}regelScherm()}]]);
 m.querySelectorAll('[data-r]').forEach(e=>{const k=e.dataset.r;e.value=cfg[k];e.onchange=()=>{cfg[k]=typeof G.DEFAULTS[k]==='number'?+e.value:e.value;try{localStorage.setItem('wb-regels',JSON.stringify({...cfg,v:2}))}catch(x){}}})}
// de vier teams liggen vast: iedereen weet zijn team door het puzzelstuk
function nieuwSpel(){leesRegels();spelersScherm()}
/* ---- spelers: wie zit er in welk team? Nodig om een skihutvraag over iemand uit het team te kiezen ---- */
function leesSpelers(){try{return JSON.parse(localStorage.getItem('wb-spelers')||'{}')}catch(e){return {}}}
async function spelersScherm(){let N=leesSpelers();if(!Object.keys(N).length){const d=await db();if(d&&dbNamen)try{const s=await Promise.race([dbNamen.get(),new Promise(ok=>setTimeout(ok,4000))]);if(s&&s.exists)N=JSON.parse(s.data().namen)}catch(e){}}
 const bewaarN=()=>{for(const t of TEAMS)N[t.n]=[...m.querySelectorAll(`[data-team="${t.n}"] input`)].map(x=>x.value.trim()).filter(Boolean);try{localStorage.setItem('wb-spelers',JSON.stringify(N))}catch(e){}meld0()};
 const m=scherm(`<h1>Wie speelt er mee?</h1><p>Vul per team de namen in. De skihutten stellen vragen over iemand uit het team dat er staat.</p><div class="spelers">${TEAMS.map(t=>`<fieldset data-team="${t.n}" style="--t:${t.c}"><legend><img src="spel/teams/${t.f}.jpg" alt="Team ${t.n}"></legend><div></div><button type="button" class="ghost">Speler erbij</button></fieldset>`).join('')}</div><p data-k3="let" class="let"></p>`,
  [['Verder','go',()=>{bewaarN();if(dbNamen)dbNamen.set({namen:JSON.stringify(N),t:Date.now()}).catch(()=>{});test=false;newGame(TEAMS.map((t,i)=>({...t,i}))).then(()=>vasteVolgorde().length?uitlegScherm():volgordeScherm())}],['Terug','ghost',()=>{bewaarN();startMenu()}]]);
 const let_=m.querySelector('[data-k3]'),meld0=()=>{const leeg=TEAMS.filter(t=>!(N[t.n]||[]).length).map(t=>t.n);let_.textContent=leeg.length?`Nog geen namen bij ${leeg.join(', ')}. Zonder namen krijgt een team algemene vragen.`:''};
 const veld=(f,v='')=>{const r=document.createElement('label'),n=f.querySelectorAll('input').length+1;r.innerHTML=`<input type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Speler ${n}" aria-label="Speler ${n} van team ${f.dataset.team}">`;const i=r.firstChild;i.value=v;i.oninput=bewaarN;i.onkeydown=e=>{if(e.key!=='Enter')return;const a=[...m.querySelectorAll('.spelers input')];(a[a.indexOf(i)+1]||i).focus()};f.querySelector('div').append(r);return i};
 m.querySelectorAll('fieldset').forEach(f=>{const l=N[f.dataset.team]||[];for(let i=0;i<Math.max(2,l.length);i++)veld(f,l[i]);f.querySelector('button').onclick=()=>veld(f).focus()});meld0()}
const vraagVoor=t=>{if(!t.spelers.length)return {v:HUTVRAGEN[Math.random()*HUTVRAGEN.length|0],wie:null};const wie=t.spelers[t.vraag%t.spelers.length];t.vraag++;return {v:SPELERVRAGEN[Math.random()*SPELERVRAGEN.length|0].replace('{n}',wie),wie}};
function volgordeScherm(){let n=0;const m=scherm(`<h1>Wie begint?</h1><p>Welke berg komt er uit de mist? Dat team is als eerste aan de beurt.</p><div class="ord" style="--n:${teams.length}">${teams.map((t,i)=>`<figure><div class="fl"><b>${i+1}</b></div><figcaption></figcaption></figure>`).join('')}</div>`,
  [['Onthul team 1','go',e=>{const b=e.currentTarget;if(n<teams.length){const t=teams[n],f=m.querySelectorAll('.ord figure')[n],im=new Image();im.src='spel/teams/'+t.f+'.jpg';im.alt='Team '+t.n;f.querySelector('.fl').append(im);f.querySelector('figcaption').textContent=t.n;n++;b.textContent=n<teams.length?'Onthul team '+(n+1):'Verder'}else uitlegScherm()}]])}
function uitlegScherm(){const mid=cfg.transport==='schep'?'schep':'sneeuwscooter';
 scherm(`<h1>Zo win je</h1><div class="doel">
 <div><img src="spel/rad/i/pouch.png" alt=""><b>1. Reis over het bord</b><span>Een pad kost ${cfg.pad} munt, een lift ${cfg.lift} en een piste is gratis. Hooguit ${cfg.stappen} stappen per beurt.</span></div>
 <div><img src="spel/rad/i/stein.png" alt=""><b>2. Bezoek de skihutten</b><span>Elk bezoek geeft munten en ${cfg.hutStukken==='een'?'één schatstuk':'schatstukken'}. Er zijn er zes: X, Y, Z, een oude foto, de sleutel en de ${mid}. Wat waar ligt is elk spel anders.</span></div>
 <div><img src="spel/rad/i/keyhole.png" alt=""><b>3. Kies de goede graafplek</b><span>Er zijn ${schat.plekken.length} genummerde graafplekken. X en Y wijzen op je GPS één vak aan met 1 tot 3 plekken. De hoogte Z of de oude foto verraadt welke het is.</span></div>
 <div><img src="spel/rad/i/chest.png" alt=""><b>4. Graaf en open</b><span>Graven kan met de ${mid}, openen alleen met de sleutel. Mis graven kost je beurt${cfg.mis?` en ${munten(cfg.mis)}`:''}. Het eerste team dat de kist opent wint.</span></div></div>
 <p>Heb je aan het begin van je beurt geen munten, dan draai je eerst aan het rad voor 0, 1 of 2 munten. ${cfg.startmunten?'':'Zo begint iedereen. '}${cfg.boosts==='ja'?'Munten over? Koop er een boost mee. ':''}Elk team krijgt 2 geheime kaarten en 1 skill. Laat ze niet aan de andere teams zien.</p>`,[['Naar het dorp','go',()=>showHandoff()]])}

/* ---- schatstukken ---- */
const SNAAM={x:'X-coördinaat',y:'Y-coördinaat',z:'Z-coördinaat',foto:'Oude foto',sleutel:'Sleutel',graaf:()=>cfg.transport==='schep'?'Schep':'Sneeuwscooter'};
const naam=k=>typeof SNAAM[k]==='function'?SNAAM[k]():SNAAM[k];
const aantal=t=>G.STUKKEN.filter(k=>t.stuk[k]).length;
const itemImg=k=>k==='foto'?maakFoto(T()):k==='sleutel'?'spel/schat/item-sleutel.png':`spel/schat/item-${cfg.transport}.png`;
function stukken(t,keys,leeg){const d=document.createElement('div');d.className='stk'+(keys.length<6?' groot':'');d.style.gridTemplateColumns=keys.length<6?`repeat(${keys.length},minmax(0,330px))`:'';d.style.justifyContent='center';
 for(const k of keys){const h=t.stuk[k],n=document.createElement(h&&!'xyz'.includes(k)?'button':'div');
  if(!h){n.className='leeg';n.textContent=naam(k)+' ontbreekt'}
  else if('xyz'.includes(k)){n.className='lcd';n.innerHTML=`<span>${k.toUpperCase()}</span><b>${G.bereikTekst(k,schat[k])}</b><span>${{x:'naar het oosten',y:'naar het noorden',z:'meter hoog'}[k]}</span>`}
  else{n.innerHTML=`<img src="${itemImg(k)}" alt="${naam(k)}"><span>${naam(k)}</span>`;n.onclick=()=>bekijk(itemImg(k),naam(k))}
  d.append(n)}return d}
function bekijk(src,alt){viewerCard=null;q('vImg').src=src;q('vImg').alt=alt;q('vCap').textContent=alt;q('vFlip').hidden=true;q('vPlay').hidden=true;show('viewer');q('vClose').focus()}
// paneel met vrije inhoud; geeft de index van de gekozen knop terug
function paneel(titel,tekst,inhoud,knoppen){return new Promise(ok=>{q('chT').textContent=titel;q('chP').textContent=tekst;const box=q('chO');box.innerHTML='';box.className='';if(inhoud)box.append(inhoud);const r=document.createElement('div');r.className='vl';r.style.marginTop='14px';
 knoppen.forEach((k,i)=>{const b=document.createElement('button');b.textContent=k;b.className=i===knoppen.length-1||knoppen.length===4?'go':'ghost';b.onclick=()=>{show('choice',false);ok(i)};r.append(b)});box.append(r);show('choice');r.lastChild.focus()})}
// welke schatstukken liggen er voor dit team nog in deze skihut?
const inHut=(t,n)=>G.STUKKEN.filter(k=>t.lot[k]===G.bergVan(n)&&!t.stuk[k]);
const kanBlijven=t=>{const n=nodeById(t.at);return cfg.hutBlijf==='ja'&&n.type==='skihut'&&t.huts.has(n.id)&&inHut(t,n).length>0};
function openKoffer(){const t=T(),nog=L.nodes.filter(h=>h.type==='skihut'&&t.huts.has(h.id)&&inHut(t,h).length),n=aantal(t),kan=t.stuk.x&&t.stuk.y&&t.stuk.z;paneel('Jullie schatstukken',n===6?'Alles compleet! Ga graven bij '+plekTekst(t)+'.':(kan||t.stuk.x||t.stuk.y||t.stuk.z?`De schat kan nog liggen bij ${plekTekst(t)}. `:'')+(nog.length?`Er ligt nog iets voor jullie in ${nog.map(h=>h.name).join(' en ')}.`:'De rest ligt in de skihutten waar jullie nog niet waren.'),stukken(t,G.STUKKEN),['Sluiten'])}
function laadPlaatjes(){for(const u of ['sleutel','graaf'].map(itemImg).concat(teams.flatMap(t=>t.cards.map(c=>'spel/kaarten/'+c.afbeelding))))new Image().src=u}
function toonKist(){if(kistMark){P.sc.remove(kistMark);kistMark=null}if(!schat||!schat.dug.length||cfg.kist!=='iedereen')return;const g=makeAsset('loot');g.scale.setScalar(1.3);g.position.copy(P.pos[schat.id]);g.position.x+=2.6*M;g.position.z+=1.2*M;g.position.y=P.hAt(g.position.x,g.position.z)+.1;P.sc.add(g);kistMark=g}
const kistHier=t=>schat.id===t.at&&(cfg.kist==='iedereen'?schat.dug.length>0:schat.dug.includes(t.i));
const plekHier=t=>schat.plekken.find(p=>p.id===t.at);
const kanGraven=t=>!!t.stuk.graaf&&!!plekHier(t)&&!schat.leeg.includes(plekHier(t).nr)&&!kistHier(t);
/* ---- graafplekken: vaste, genummerde plekken op het bord ---- */
const plekTekst=t=>{const o=G.over(schat,t).map(p=>p.nr);if(o.length>6)return `${o.length} van de ${schat.plekken.length} graafplekken`;return (o.length>1?'graafplekken ':'graafplek ')+(o.length>1?o.slice(0,-1).join(', ')+' of '+o.at(-1):o[0])};
// weggestreept volgens de hints van het team dat aan de beurt is; een open kuil is voor iedereen leeg
function toonPlekken(){if(!schat||!teams)return;const nog=new Set((route?G.over(schat,T()):schat.plekken).map(p=>p.nr));for(const p of schat.plekken)if(P.nodeObj[p.id])zetPlek(P.nodeObj[p.id],schat.leeg.includes(p.nr)?'leeg':p.id===schat.id&&schat.dug.length?'kist':nog.has(p.nr)?'open':'weg')}
// De oude foto wordt gemaakt van het bord zelf, dus hij klopt met elke indeling en elke graafplek.
// Elk team krijgt een eigen, willekeurige kijkhoek (t.hoek), dus dezelfde plek ziet er elk spel anders uit.
let foto={};
function maakFoto(t){if(foto[t.i])return foto[t.i];const v=P.pos[schat.id].clone();v.y=P.hAt(v.x,v.z);const vrij=(a,b)=>{for(let i=1;i<12;i++){const q=a.clone().lerp(b,i/12);if(q.y<P.hAt(q.x,q.z)+.4)return false}return true};
 // kies de kijkrichting met de meeste herkenbare punten (liften, hutten, dorp) in beeld
 const punt=[];for(const e of L.edges)if(e.type==='lift')for(const k of [0,.33,.66,1]){const q=P.pos[e.from].clone().lerp(P.pos[e.to],k);punt.push([q,1])}for(const n of L.nodes)if(n.type!=='graaf')punt.push([P.pos[n.id],['start','skihut','speciaal','loot','bus'].includes(n.type)?2:.8]);
 const ver=(17+(t.hoek*977%1)*8)*1.2,zicht=[];for(let i=0;i<24;i++){const h=i*Math.PI/12,d=new THREE.Vector3(Math.cos(h),0,Math.sin(h)),c=v.clone().addScaledVector(d,-ver);c.y=Math.max(P.hAt(c.x,c.z)+4,v.y+ver*.42);if(!vrij(c,v.clone().add(new THREE.Vector3(0,1.5,0))))continue;
  let s=0;for(const [q,w] of punt){const r=q.clone().sub(c).setY(0),l=r.length();if(l<9||l>150||r.normalize().dot(d)<.93)continue;const top=q.clone();top.y+=3;if(vrij(c,top))s+=w*30/Math.max(20,l)}s-=Math.max(0,c.y-v.y-13)*.2;zicht.push({s,c,d})}
 // geen boom voor de lens
 const bomen=P.bomen();const rc=new THREE.Raycaster(),open=({c,d})=>[-3,0,3].every(z=>{const doel=v.clone().add(new THREE.Vector3(-d.z*z,2.2,d.x*z)).sub(c);rc.set(c,doel.clone().normalize());rc.far=doel.length()+3;return !rc.intersectObjects(bomen,false).length});
 zicht.sort((a,b)=>b.s-a.s);const goed=zicht.filter(open),ruim=goed.filter(z=>z.s>=Math.min(1.2,goed[0].s*.2)&&z.s>0),kan=(ruim.length>5?ruim:goed.slice(0,8)).sort((a,b)=>Math.atan2(a.d.z,a.d.x)-Math.atan2(b.d.z,b.d.x));let beste=kan[t.hoek*kan.length|0]||zicht[0];if(!beste){const d=new THREE.Vector3(0,0,-1);beste={d,c:v.clone().add(new THREE.Vector3(0,14,15))}}
 const cam=new THREE.PerspectiveCamera(50,4/3,.5,4000);cam.position.copy(beste.c);cam.lookAt(v.clone().addScaledVector(beste.d,14).add(new THREE.Vector3(0,3.2,0)));
 // schep en sneeuwpop bij de plek, alles van het spel even weg
 const pop=new THREE.Group(),wit=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),hout=new THREE.MeshStandardMaterial({color:0x4a2f1a}),zij=new THREE.Vector3(-beste.d.z,0,beste.d.x);
 for(const [r,y] of [[.95,.75],[.68,2],[.46,2.95]]){const b=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),wit);b.position.y=y;b.castShadow=true;pop.add(b)}const hoed=new THREE.Mesh(new THREE.CylinderGeometry(.36,.4,.6,14),hout);hoed.position.y=3.6;pop.add(hoed);
 const sch=new THREE.Group(),st=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,3,8),hout),bl=new THREE.Mesh(new THREE.BoxGeometry(.9,1,.12),hout);st.position.y=1.9;bl.position.y=.3;sch.add(st,bl);sch.position.copy(zij).multiplyScalar(2);sch.rotation.z=.22;pop.add(sch);pop.scale.setScalar(1.2);pop.position.copy(v);pop.position.addScaledVector(zij,-1);
 const weg=[kistMark,...marks,...teams.map(t=>t.pawn),...schat.plekken.map(p=>P.nodeObj[p.id])].filter(Boolean),was=weg.map(o=>o.visible);weg.forEach(o=>o.visible=false);P.sc.add(pop);
 const W=800,H=600,k=P.foto(cam,W,H),g=k.getContext('2d',{willReadFrequently:true});P.sc.remove(pop);weg.forEach((o,i)=>o.visible=was[i]);
 // vergeeld: grijs met opgerekt contrast, sepia, korrel, donkere randen en een lichte lijst
 const im=g.getImageData(0,0,W,H),a=im.data,l=new Uint8Array(W*H),hist=new Uint32Array(256);for(let i=0;i<l.length;i++){l[i]=a[i*4]*.35+a[i*4+1]*.5+a[i*4+2]*.15;hist[l[i]]++}let lo=0,hi=255;for(let n=0;n<l.length*.02;)n+=hist[lo++];for(let n=0;n<l.length*.01;)n+=hist[hi--];
 for(let i=0;i<l.length;i++){const x=(i%W)/W-.5,y=(i/W|0)/H-.5,q=Math.pow(Math.max(0,Math.min(1,(l[i]-lo)/Math.max(20,hi-lo))),1.5)*(1-1.1*(x*x+y*y))+(Math.random()-.5)*.07;a[i*4]=46+q*200;a[i*4+1]=30+q*182;a[i*4+2]=18+q*140}g.putImageData(im,0,0);
 g.strokeStyle='#eadcb8';g.lineWidth=34;g.strokeRect(0,0,W,H);return foto[t.i]=k.toDataURL('image/jpeg',.86)}
function meld(txt){nieuws.push(txt)}
async function graafHier(){const t=T();route=false;reach=null;selTarget=null;drawMarks();['hint','pick','extra','skip','gpsBtn','gps','kistBtn','arrive'].forEach(k=>show(k,false));mode='normal';
 const nr=plekHier(t).nr;
 if(t.at!==schat.id){const d=addCoins(t,-cfg.mis);schat.leeg.push(nr);toonPlekken();meld(`Team ${t.n} groef bij graafplek ${nr} en vond niets.`);tegelKaart('Mis!',`Alleen sneeuw en stenen. Bij graafplek ${nr} ligt geen schat.${d?` Het graven kostte ${munten(-d)}.`:''} Er ligt nu een open kuil, dus de andere teams zien dit ook.`);arriveDone('');return}
 schat.dug.push(t.i);toonKist();if(t.stuk.sleutel){openKist();return}
 meld(cfg.kist==='iedereen'?`Team ${t.n} groef de schatkist op, maar heeft geen sleutel. De kist staat bij graafplek ${nr}!`:`Team ${t.n} heeft iets gevonden…`);
 tegelKaart('De schatkist!','Jullie hebben hem opgegraven, maar hij zit op slot en jullie hebben de sleutel niet.'+(cfg.kist==='iedereen'?' De kist blijft hier staan. Elk team met een sleutel kan hem openen, dus wees snel!':' Haal de sleutel en kom terug.'));arriveDone('');q('aRes').hidden=true}
function tegelKaart(titel,tekst){show('cards');q('aType').textContent='Graven';q('aName').textContent=titel;q('aText').textContent=tekst;q('aAct').innerHTML='';q('aRes').hidden=true;show('arrive')}
function openKist(){const t=T();klaar=true;schat.winnaar=t.i;bewaar();eindScherm(t)}
function eindScherm(w){alles();show('setup');root.style.setProperty('--team',w.c);const rij=G.uitslag(teams,w.i);
 const m=scherm(`<img class="win" src="spel/rad/i/chest.png" alt="De geopende schatkist"><h1>Team ${w.n} vindt de schat!</h1><p>De sleutel past, het slot springt open en de kist zit vol zilver. Gewonnen in ronde ${round}.</p><div class="rank">${rij.map((t,i)=>`<div style="--t:${t.c}"><b>${i+1}</b><span><b>${t.n}</b><small>skihutten ${t.punten.hut} · geheime kaarten ${t.punten.ster} · lootboxen ${t.punten.loot} · ${t.coins} munten over</small></span><b>${i?G.punten(t)+' punten':'Schat'}</b></div>`).join('')}</div>`,
  [['Nieuw spel','go',()=>{ruimOp();startMenu()}],['Terug naar Winterberg','ghost',close]]);
 for(let i=0;i<40;i++){const c=document.createElement('i');c.className='conf';c.style.cssText=`left:${Math.random()*100}vw;background:${['#e2ad4c','#f6e7c4','#a8242b',w.c][i%4]};animation-duration:${3+Math.random()*4}s;animation-delay:${-Math.random()*6}s`;m.append(c)}}
const slot=t=>(t.i*Math.PI/2)+Math.PI/4;
// K = hoeveel verder alles hier uit elkaar ligt dan op het oude bord, M = hoeveel groter de tegels en pionnen zijn
let K=1,M=1,PS=.5;
function idlePos(t,id=t.at){const v=P.pos[id].clone(),a=slot(t);v.x+=Math.cos(a)*1.9*M;v.z+=Math.sin(a)*1.9*M;v.y=Math.max(v.y,P.hAt(v.x,v.z))+.5;return v}
function placeIdle(t){t.pawn.position.copy(idlePos(t));t.pawn.rotation.set(0,0,0)}
function showHandoff(){const t=T();route=false;reach=null;toonPlekken();alles();bewaar();root.style.setProperty('--team',t.c);q('hRound').textContent='Ronde '+round;q('hInit').textContent=t.n[0];q('hTeam').textContent=t.n;q('hSpelers').textContent=t.spelers.join(', ');q('hSpelers').hidden=!t.spelers.length;
 q('hText').textContent=t.skip?'Dit team slaat deze beurt over.':'Geef de iPad aan dit team. Druk op de knop als jullie er klaar voor zijn.';q('start').textContent=t.skip?'Volgend team':'Start onze beurt';
 const nw=nieuws.slice(t.lees).slice(-4),ul=q('hNieuws');ul.innerHTML='';for(const x of nw){const li=document.createElement('li');li.textContent=x;ul.append(li)}ul.hidden=!nw.length;
 show('handoff');q('start').focus()}
function volgende(){const t=T();for(const b of blocks)if(b.n[t.i]>0)b.n[t.i]--;blocks=blocks.filter(b=>Object.values(b.n).some(x=>x>0));t.ev={bus:0};turn=(turn+1)%teams.length;if(turn===0)round++;showHandoff()}
async function eindBeurt(){const t=T(),tegel=nodeById(t.at);show('arrive',false);for(const k of ['Herrlohkopf','Kappe'])if(tegel.name===k)t.bezocht.add(k);
 const v={tegel,busTotaal:L.edges.filter(e=>e.type==='bus').length};
 for(const c of t.cards){const r=c.kind==='secret'&&!c.used&&G.SECRET[c.id];if(!r||!r.ok(t,v))continue;c.used=true;if(r.munt)addCoins(t,r.munt);t.punten.ster+=r.ster;renderCards();
  const im=new Image();im.src='spel/kaarten/'+c.afbeelding;im.alt=c.titel;im.style.cssText='max-height:46vh;border-radius:12px';await paneel('Geheime kaart gelukt!',`${c.titel}: ${r.munt?`+${r.munt} munten en `:''}${r.ster} ${r.ster===1?'punt':'punten'}.`,im,['Mooi!'])}
 volgende()}

/* ---- route choice ---- */
function budget(t){const h=G.skill(t)==='skill-pistenbully'?Math.min(3,cfg.stappen):cfg.stappen,x=t.nu.extra?2:0;return mode==='free'?[freeSteps,freeSteps]:t.turboNow?[t.coins*2,h*2+x]:[t.coins,h+x]}
function pay(c){const t=T();return mode==='free'?0:t.turboNow&&mode!=='taxi'?Math.ceil(c/2):c}
const munt=c=>c===0?'gratis':c+(c===1?' munt':' munten');
function computeReach(t){
 if(mode==='heli'){const best={};for(const n of L.nodes)if(n.id!==t.at&&!['skihut','graaf'].includes(n.type))best[n.id]=[0,1];return {best,path:id=>[{from:t.at,to:id,e:{id:'heli',type:'heli'}}]}}
 if(mode==='taxi'){const best={};for(const n of L.nodes)if(n.id!==t.at&&n.type==='bus')best[n.id]=[taxi,1];return {best,path:id=>[{from:t.at,to:id,e:{id:'taxi',type:'taxi'}}]}}
 const [B,H]=budget(t),R=G.bereik(L,t.at,B,H,e=>G.prijs(e,t,cfg,blocks,mode==='free'),mode==='normal'&&G.skill(t)==='skill-freerider'?G.offpiste(L,t.at):[]);
 // een graafplek is pas een bestemming als je er iets kunt: graven, of een opgegraven kist openen
 const nog=new Set(G.over(schat,t).map(p=>p.id));for(const n of L.nodes)if(n.type==='graaf'&&R.best[n.id]){const kist=schat.id===n.id&&(cfg.kist==='iedereen'?schat.dug.length>0:schat.dug.includes(t.i));if(!(kist?t.stuk.sleutel:t.stuk.graaf&&nog.has(n.id)))delete R.best[n.id]}return R}
const pathTo=id=>reach.path(id);
function groundGap(c,me){let g=1e9;for(let i=0;i<=8;i++){const v=c.clone().lerp(me,i/10);g=Math.min(g,v.y-P.hAt(v.x,v.z))}return g}
// de eerste beurt van een team: kaarten bekijken, startmunten draaien, en dan pas op pad
async function eersteBeurt(t){const groot=c=>{const d=document.createElement('div');d.className='kgroot';for(const x of c){const im=new Image();im.src='spel/kaarten/'+x.afbeelding;im.alt=x.titel||x.naam;if(x.kind==='skill')im.className='wide';d.append(im)}return d},hier=()=>teams&&T()===t;
 const sec=t.cards.filter(c=>c.kind==='secret'),sk=t.cards.filter(c=>c.kind==='skill');
 await paneel('Jullie geheime kaarten','Laat ze niet aan de andere teams zien.',groot(sec),[sk.length?'Verder naar jullie skill':'Begrepen']);
 if(sk.length&&hier())await paneel('Jullie skill','Deze geldt het hele spel. Jullie kaarten vind je straks linksonder.',groot(sk),['Begrepen']);
 if(!hier())return false;
 if(!t.coins&&!await draaiRad(t))return false;
 // Vroegboeker: 3 minder, maar altijd 1 munt over voor de eerste stap
 if(G.skill(t)==='skill-vroegboeker'){const w=Math.min(3,t.coins-1);if(w>0){addCoins(t,-w);await paneel('Vroegboeker',`Jullie skipas is al betaald. Dat kost nu ${munten(w)}, dus jullie beginnen met ${munten(t.coins)}.`,null,['Verder']);if(!hier())return false}}
 t.gezien=true;return true}
// het rad: altijd als een team aan het begin van zijn beurt geen munten heeft, en één keer per beurt als het nergens heen kan
async function draaiRad(t){t.nu.rad=true;show('cards',false);const o=await window.Rad.spin('gewoon',t.n);if(!teams||T()!==t)return false;show('cards');addCoins(t,o.coins);return true}
async function startTurn(){const t=T();if(t.skip){t.skip--;t.lees=nieuws.length;volgende();return}
 mode='normal';t.turboNow=t.turbo;t.turbo=false;t.nu={};t.lees=nieuws.length;t.ev={bus:0};['top','cards'].forEach(k=>show(k));q('tName').textContent='Team '+t.n;coinsUI();renderCards();
 if(!t.gezien){if(!await eersteBeurt(t))return}else if(!t.coins&&!await draaiRad(t))return;
 planRoute()}
function planRoute(){const t=T();route=mode!=='free';toonPlekken();reach=computeReach(t);selTarget=null;show('pick',false);q('gGo').disabled=true;drawMarks();
 const me=t.pawn.position.clone(),ids=Object.keys(reach.best);let dir=new THREE.Vector3(0,0,-1);
 if(ids.length){const c=new THREE.Vector3();ids.forEach(i=>c.add(P.pos[i]));c.divideScalar(ids.length);dir=c.sub(me).setY(0);if(dir.length()<1)dir.set(0,0,-1);dir.normalize()}
 // schuin van achter de pion, ver genoeg om de meeste bereikbare tegels te zien
 const ver=ids.map(i=>P.pos[i].distanceTo(me)).sort((a,b)=>a-b),bereikt=ver.length?Math.min(70*K,ver[Math.floor(ver.length*.6)]):20*K,af=Math.max(30*K,Math.min(78*K,bereikt*1.15));
 P._oc.target.copy(me).addScaledVector(dir,Math.min(26*K,bereikt*.42)).add(new THREE.Vector3(0,2,0));P._cam.position.copy(me).addScaledVector(dir,-af*.62).add(new THREE.Vector3(0,af*.74,0));
 if(groundGap(P._cam.position,me)<6*K)P._cam.position.y+=16*K;
 Object.assign(P._oc,{enablePan:true,minDistance:10*M,maxDistance:110*K,maxPolarAngle:1.3});P._oc.enabled=true;P._oc.update();
 show('hint');show('gpsBtn');show('kistBtn');show('skip',mode==='free');extraKnoppen();
 q('hint').textContent=mode==='heli'?'Helikopter: tik op de tegel waar jullie willen landen':mode==='taxi'?'Sneeuwtaxi: tik op de bushalte waar jullie heen willen':mode==='free'?`Gratis stappen (${freeSteps}): tik op een tegel, of sla over`:ids.length?(t.turboNow?'Turbo! Elke munt is 2 stappen. Tik op een gouden tegel':(t.nu.extra||t.nu.lift?`${[t.nu.extra&&`Jullie mogen nu ${budget(t)[1]} stappen`,t.nu.lift&&'Liften zijn deze beurt gratis'].filter(Boolean).join('. ')}. Tik op een gouden tegel`:'Tik op een gouden tegel, of open de GPS')):'Niet genoeg munten om te bewegen.';
 if(!ids.length){const wf=mode==='free';if(wf){mode='normal';['skip','hint','gpsBtn'].forEach(k=>show(k,false));arriveDone('Geen tegel bereikbaar met de gratis stappen.')}else q('hint').textContent=!t.nu.rad?'Jullie munten zijn niet genoeg om verder te komen. Draai aan het rad.':t.coins?'Jullie munten zijn niet genoeg om verder te komen. Bewaar ze voor de volgende beurt.':'Geen munten deze beurt. Volgende beurt draaien jullie opnieuw.'}}
function extraKnoppen(){const t=T(),box=q('extra');box.innerHTML='';const b=(txt,cls,fn)=>{const x=document.createElement('button');x.textContent=txt;x.className=cls;x.onclick=fn;box.append(x)};
 if(mode==='heli')b('Toch niet vliegen','ghost',()=>{mode='normal';planRoute()});
 if(mode==='normal'&&kanBlijven(t))b('Blijf hier voor nog een opdracht','go',()=>{route=false;reach=null;selTarget=null;drawMarks();['hint','pick','extra','gpsBtn','kistBtn'].forEach(k=>show(k,false));arrive()});
 if(mode==='taxi')b('Toch geen taxi','ghost',()=>{mode='normal';planRoute()});
 if(mode==='normal'){if(kistHier(t)&&t.stuk.sleutel)b('Open de kist','go',openKist);if(kanGraven(t))b('Graaf hier','go',graafHier);
  if(!Object.keys(reach.best).length){if(!t.nu.rad)b('Draai aan het rad','go',async()=>{route=false;['hint','extra','gpsBtn','kistBtn'].forEach(k=>show(k,false));if(await draaiRad(t))planRoute()});else b('Beurt beëindigen',box.children.length?'ghost':'go',()=>{route=false;reach=null;selTarget=null;['hint','pick','extra','gpsBtn','kistBtn'].forEach(k=>show(k,false));eindBeurt()})}}
 show('extra',!!box.children.length)}
function labelSprite(txt,kleur){const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.fillStyle=kleur||'rgba(42,26,12,.94)';g.strokeStyle=kleur?'#fff6dc':'#e2ad4c';g.lineWidth=8;
 g.beginPath();g.roundRect(8,8,240,96,26);g.fill();g.stroke();g.beginPath();g.moveTo(108,104);g.lineTo(128,124);g.lineTo(148,104);g.fill();g.fillStyle=kleur?'#1d120a':'#f6e7c4';g.font='800 54px "Alegreya Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,58);
 const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,depthTest:false,transparent:true,fog:false,toneMapped:false}));s.scale.set(4,2,1);s.renderOrder=10;return s}
function drawMarks(){marks.forEach(m=>P.sc.remove(m));marks=[];if(!reach)return;
 for(const [id,[c]] of Object.entries(reach.best)){const v=P.pos[id],G=new THREE.Group();G.position.copy(v);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4*M,.24*M,10,56),new THREE.MeshBasicMaterial({color:id===selTarget?0xffffff:0xffc84a,toneMapped:false}));ring.rotation.x=Math.PI/2;ring.position.y=.9;G.add(ring);G.userData.ring=ring;
  const lb=labelSprite(munt(pay(c)));lb.position.y=6.5*M;G.userData.lb=lb;G.add(lb);P.sc.add(G);marks.push(G)}
 {const G=new THREE.Group(),lb=labelSprite('Jullie',T().c);G.position.copy(T().pawn.position);lb.position.y=7.4*M;G.userData.lb=lb;G.add(lb);P.sc.add(G);marks.push(G)}
 if(selTarget){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0xffe08a,toneMapped:false}),sg=new THREE.SphereGeometry(.3*M,10,8);
  for(const s of pathTo(selTarget)){const a=P.pos[s.from],b=P.pos[s.to],lijn=P.route&&P.route(s),lk=lijn&&lengtes(lijn),n=Math.max(2,Math.round((lk?lk.at(-1):a.distanceTo(b))/(2.5*M)));for(let i=1;i<n;i++){const v=lk?langsLijn(lijn,lk,i/n):a.clone().lerp(b,i/n);if(!lk||s.e.type!=='lift')v.y=(s.e.type==='lift'?a.y+(b.y-a.y)*i/n+2.2:P.hAt(v.x,v.z))+.9;const d=new THREE.Mesh(sg,m);d.position.copy(v);g.add(d)}}
  P.sc.add(g);marks.push(g)}}
const lengtes=p=>{const c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+p[i].distanceTo(p[i-1]));return c};
const langsLijn=(p,c,k)=>{const d=k*c.at(-1);let i=1;while(i<p.length-1&&c[i]<d)i++;return p[i-1].clone().lerp(p[i],(d-c[i-1])/((c[i]-c[i-1])||1))};
function tap3d(e){if(moving||!reach||!q('handoff').hidden||!q('setup').hidden||!q('choice').hidden)return;const r=P.rd.domElement.getBoundingClientRect(),m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
 const rc=new THREE.Raycaster();rc.setFromCamera(m,P._cam);const hit=rc.intersectObjects(P.hit().children,false).find(h=>reach.best[h.object.userData.nodeId]);if(hit)choose(hit.object.userData.nodeId)}
function routeText(id){const p=pathTo(id),c=pay(reach.best[id][0]);return `${p.length} ${p.length===1?'stap':'stappen'} · ${munt(c)} · via ${[...new Set(p.map(s=>s.e.type==='lift'?'lift '+(s.e.label||''):s.e.type==='off'?'off-piste':s.e.type==='heli'?'helikopter':s.e.type==='taxi'?'sneeuwtaxi':s.e.type))].join(', ')}`}
function choose(id){selTarget=id;const n=nodeById(id);q('pName').textContent=n.name;q('pMeta').textContent=routeText(id);show('pick');show('hint',false);drawMarks();drawGps();gpsInfo();q('gGo').disabled=false}

/* ---- cards ---- */
function renderCards(){const t=T(),box=q('cards');box.innerHTML='';
 t.cards.forEach((c,i)=>{const b=document.createElement('button');b.className=(c.kind==='skill'?'skl':'sec')+(c.used?' used':'');b.setAttribute('aria-label',(c.kind==='skill'?'Skill: ':'Geheime kaart: ')+(c.titel||c.naam));
  b.innerHTML=`<img src="spel/kaarten/${c.afbeelding}" alt=""><span class="lbl">${c.kind==='skill'?'skill':'geheim'}</span>`;b.onclick=()=>openCard(c);box.append(b)})}
function openCard(c){viewerCard=c;viewerBack=false;q('vImg').src='spel/kaarten/'+c.afbeelding;q('vImg').alt=c.titel||c.naam;
 q('vCap').textContent=c.kind==='skill'?`${c.naam}: ${c.voordeel} Nadeel: ${c.nadeel}`:`${c.titel}: ${c.opdracht} Beloning: ${c.beloning}`;
 q('vFlip').hidden=c.kind==='skill'||!KAART.achterkant;q('vFlip').textContent='Achterkant';q('vPlay').hidden=!speelbaar(c);show('viewer');q('vClose').focus()}

/* ---- boosts: eenmalig, kopen met munten of vinden in een lootbox; te gebruiken vóór je beweegt ---- */
const BOOSTS={extra:{n:'Vers gewaxt',ic:'boost-extra',p:'pExtra',d:'Eén beurt lang mogen jullie 2 stappen verder.'},lift:{n:'Dagskipas',ic:'boost-lift',p:'pLift',d:'Eén beurt lang zijn alle liften gratis.'},taxi:{n:'Sneeuwtaxi',ic:'boost-taxi',p:'pTaxi',d:'Rijd meteen naar een bushalte naar keuze.'},schild:{n:'Geluksklaver',ic:'boost-schild',p:'pSchild',d:'Sneeuwstorm, zakkenroller of verkeerde bordjes tegen jullie mislukt één keer.'}};
let taxi=0; // prijs van de taxirit die nu gekozen wordt, 0 = uit een lootbox
function openBoosts(){const t=T(),d=document.createElement('div');d.className='boosts';if(!route||moving)return;
 for(const k in BOOSTS){const B=BOOSTS[k],heb=t.boosts[k]||0,p=cfg[B.p],klaar=k==='schild'?heb>0:!!t.nu[k],b=document.createElement('button'),koop=cfg.boosts==='ja';
  b.dataset.b=k;b.disabled=klaar||!heb&&(!koop||t.coins<p);b.innerHTML=`<img src="spel/rad/i/${B.ic}.png" alt=""><b>${B.n}</b><span>${B.d}</span><em>${klaar?(k==='schild'?'Zit klaar':'Actief deze beurt'):heb?'Gebruik, gratis':koop?'Koop voor '+munten(p):'Alleen uit een lootbox'}</em>`;
  b.onclick=()=>{show('choice',false);if(k==='taxi'){taxi=heb?0:p;mode='taxi';planRoute();return}
   if(k==='schild')t.boosts.schild=1;else{t.nu[k]=true;if(heb)t.boosts[k]--}if(!heb)addCoins(t,-p);planRoute()};d.append(b)}
 paneel('Boosts',cfg.boosts==='ja'?`Jullie hebben ${munten(t.coins)}. Elke boost werkt één keer.`:'Elke boost werkt één keer.',d,['Sluiten'])}
// een geluksklaver vangt een sabotage op en is dan op
const klaver=m=>{if(!m.boosts.schild)return false;m.boosts.schild=0;meld(`Team ${m.n} had een geluksklaver: de sabotage mislukte.`);return `Pech: team ${m.n} had een geluksklaver. De sabotage mislukt.`};

/* ---- kaarten spelen: sabotage en eenmalige skills, alleen in je eigen beurt vóór je beweegt ---- */
const ACTIEF=['secret-lift-kapot','secret-busstaking','secret-sneeuwstorm','secret-zakkenroller','secret-verkeerde-bordjes','skill-helikopter','skill-gps-tracker'];
const speelbaar=c=>route&&mode==='normal'&&!moving&&!c.used&&T().cards.includes(c)&&ACTIEF.includes(c.id);
const doelen=()=>teams.filter(m=>m!==T()&&G.skill(m)!=='skill-pistenbully');
const kiesTeam=async(titel,tekst,lijst)=>{const k=await pickOne(titel,tekst,[...lijst.map(m=>({label:'Team '+m.n+` (${m.coins} ${m.coins===1?'munt':'munten'})`,src:'spel/teams/'+m.f+'.jpg',wide:true})),{label:'Toch niet'}]);return lijst[k]||null};
const plat=n=>n.name;
async function speelKaart(c){const t=T();show('viewer',false);if(!speelbaar(c))return;let ok=false;
 const terug=x=>paneel(c.titel||c.naam,x,null,['Oké']);
 const blok=e=>{const n={};for(const m of teams)if(m!==t)n[m.i]=2;blocks.push({e,n})};
 if(c.id==='secret-lift-kapot'){const l=L.edges.filter(e=>e.type==='lift');const k=await pickOne('Welke lift gaat kapot?','Die ligt 2 rondes stil voor alle andere teams.',[...l.map(e=>({label:`Lift ${e.label||''}: ${plat(nodeById(e.from))} → ${plat(nodeById(e.to))}`})),{label:'Toch niet'}]);
  if(l[k]){blok(l[k].id);meld(`Lift ${l[k].label||''} van ${plat(nodeById(l[k].from))} naar ${plat(nodeById(l[k].to))} is kapot (2 rondes, behalve voor team ${t.n}).`);ok='De lift ligt stil.'}}
 else if(c.id==='secret-busstaking'){blok('bus');meld(`Busstaking! De bus rijdt 2 rondes alleen nog voor team ${t.n}.`);ok='De bus rijdt 2 rondes niet voor de anderen.'}
 else if(c.id==='skill-helikopter'){mode='heli';planRoute();return}
 else if(c.id==='skill-gps-tracker'){const keuze=[];for(const m of teams)if(m!==t)for(const k of ['x','y','z','foto'])if(m.stuk[k]&&!t.stuk[k])keuze.push([m,k]);
  if(!keuze.length){await terug('Er is nu geen hint die jullie nog niet hebben. Bewaar de kaart.');return}
  const i=await pickOne('Welke hint kijken jullie af?','Daarna slaan jullie je volgende beurt over.',[...keuze.map(([m,k])=>({label:`${naam(k)} van team ${m.n}`})),{label:'Toch niet'}]);if(!keuze[i])return;
  const k=keuze[i][1];t.stuk[k]=true;t.skip++;c.used=true;meld(`Team ${t.n} gluurde met de GPS-tracker bij team ${keuze[i][0].n}.`);renderCards();coinsUI();if('xyz'.includes(k))await signaal(t,k);else await paneel('Afgekeken!','Deze hint staat nu ook bij jullie schatstukken.',stukken(t,[k]),['Verder']);planRoute();return}
 else{const d=doelen();if(!d.length){await terug('Geen enkel team is te saboteren.');return}
  if(c.id==='secret-sneeuwstorm'){const m=await kiesTeam('Welk team sneeuwt in?','Dat team slaat zijn volgende beurt over.',d);if(m&&!(ok=klaver(m))){m.skip++;meld(`Sneeuwstorm! Team ${m.n} slaat een beurt over.`);ok=`Team ${m.n} slaat zijn volgende beurt over.`}}
  if(c.id==='secret-zakkenroller'){const m=await kiesTeam('Wie wordt er gerold?','Jullie pakken 2 munten af.',d);if(m&&!(ok=klaver(m))){const n=Math.min(2,m.coins);m.coins-=n;addCoins(t,n);meld(`Team ${t.n} rolde ${n} ${n===1?'munt':'munten'} van team ${m.n}.`);ok=n?`Jullie pakken ${n} ${n===1?'munt':'munten'} van team ${m.n}.`:`Team ${m.n} had niets om te pakken.`}}
  if(c.id==='secret-verkeerde-bordjes'){const m=await kiesTeam('Welk team loopt verkeerd?','Zet dat team 1 tegel terug, langs een pad of piste.',d);if(m&&!(ok=klaver(m))){const b=[...new Set(L.edges.filter(e=>!e.klein&&(e.type==='pad'||e.type==='piste')&&(e.from===m.at||e.to===m.at)).map(e=>e.from===m.at?e.to:e.from))];
    if(!b.length){await terug('Vanaf die tegel loopt geen pad of piste.');return}
    const k=await pickOne(`Waar moet team ${m.n} heen?`,'Op de nieuwe tegel gebeurt niets.',[...b.map(id=>({label:nodeById(id).name})),{label:'Toch niet'}]);if(b[k]){m.at=b[k];placeIdle(m);meld(`Verkeerde bordjes: team ${m.n} staat nu bij ${nodeById(m.at).name}.`);ok=`Team ${m.n} staat nu bij ${nodeById(m.at).name}.`}}}}
 if(ok){c.used=true;t.punten.ster++;renderCards();coinsUI();await terug(ok+' Jullie krijgen 1 punt.');planRoute()}}


/* ---- GPS ---- */
function gx(lat,lon){const [n,s,w,e]=REF.bbox,[iw,ih]=REF.img||[1400,964];return [(lon-w)/(e-w)*iw,(n-lat)/(n-s)*ih]}
const DPR=()=>Math.min(2,devicePixelRatio);
function openGps(){const t=T();show('gps');q('gTeam').textContent=t.n;q('gCoins').textContent=munten(t.coins);
 for(const k of ['x','y','z']){const e=q('g'+k.toUpperCase());e.className=t.stuk[k]?'aan':'';e.querySelector('b').textContent=t.stuk[k]?G.bereikTekst(k,schat[k]):k==='z'?'---':'--'}
 q('gGo').disabled=!selTarget;gpsInfo();sizeGps();(t.stuk.x||t.stuk.y||t.stuk.z)?gpsAlles():gpsMij();q('gBack').focus()}
const munten=n=>n+(n===1?' munt':' munten');
function gpsInfo(){const t=T(),n=selTarget&&nodeById(selTarget);q('gNaam').textContent=n?n.name:'Waar gaan jullie heen?';q('gMeta').textContent=n?routeText(selTarget):'Tik op een tegel met een gouden rand.';
 let h=0;if(n){const a=nodeById(t.at),[x1,y1]=gx(a.lat,a.lon),[x2,y2]=gx(n.lat,n.lon);h=Math.atan2(x2-x1,y1-y2)*180/Math.PI}q('gNaald').style.transform=`rotate(${h}deg)`}
// een nieuwe coördinaat komt binnen op de GPS: het signaal knippert, de strook schuift in beeld en afgevallen plekken doven uit
let sein=null;
async function signaal(t,k){const voor=G.over(schat,{stuk:{...t.stuk,[k]:false}}).length,na=G.over(schat,t);sein={k,v:0};selTarget=null;openGps();gpsAlles();const go=q('gGo'),bk=q('gBack'),e=q('g'+k.toUpperCase()),b=e.querySelector('b'),zoek=q('gSein');
 go.hidden=true;bk.hidden=true;zoek.hidden=false;zoek.textContent='Coördinaat gesignaleerd';q('gNaam').textContent=k.toUpperCase()+' wordt ontvangen…';q('gMeta').textContent='';const tekst=b.textContent;
 await tween(still?200:1100,p=>{b.textContent=p<1?tekst.replace(/\d/g,()=>Math.random()*10|0):tekst});if(!teams)return;q('gNaam').textContent=`${k.toUpperCase()} ${tekst}`;
 await tween(still?200:1500,p=>{sein.v=p*p*(3-2*p);drawGps()});if(!teams)return;sein.v=1;drawGps();
 q('gMeta').textContent=na.length===1?`Nog maar één plek over: graafplek ${na[0].nr}!`:`Van ${voor} plekken blijven er ${na.length} over: ${na.map(p=>p.nr).join(', ')}.`;
 bk.hidden=false;bk.textContent='Verder';bk.focus();await new Promise(ok=>{seinKlaar=ok});sein=null;zoek.hidden=true;go.hidden=false;bk.textContent='Terug';show('gps',false)}
let seinKlaar=null;
function gpsMij(){const n=nodeById(T().at),[x,y]=gx(n.lat,n.lon);gv={x,y,s:1.15};drawGps()}
const minZoom=()=>{const c=q('gmap');return Math.min(700/Gps.IW,c.height/c.width*700/Gps.IH)*.96};
function gpsAlles(){gv={x:Gps.IW/2,y:Gps.IH/2,s:minZoom()};drawGps()}
function zoomGps(f){gv.s=Math.max(minZoom(),Math.min(4,gv.s*f));drawGps()}
// de kaart vult altijd het scherm; past hij in zijn geheel, dan staat hij in het midden
function klemGps(){const c=q('gmap'),u=c.width/700*gv.s,hw=c.width/2/u,hh=c.height/2/u,rand=24*DPR()/u,k=(v,h,m)=>2*h>m+rand?m/2-rand/2:Math.max(h-rand,Math.min(m-h,v));gv.x=k(gv.x,hw,Gps.IW);gv.y=k(gv.y,hh,Gps.IH)}
function sizeGps(){const c=q('gmap'),r=c.getBoundingClientRect();c.width=Math.max(1,r.width*DPR());c.height=Math.max(1,r.height*DPR())}
function g2s(x,y){const c=q('gmap');return [(x-gv.x)*gv.s*(c.width/700)+c.width/2,(y-gv.y)*gv.s*(c.width/700)+c.height/2]}
function drawGps(){if(!root||q('gps').hidden||!teams||!reach&&!moving&&!sein)return;klemGps();Gps.teken({c:q('gmap'),view:gv,dpr:DPR(),L,REF,P,gx,t:T(),teams,reach,sel:selTarget,pad:pathTo,schat,signaal:sein,opened,tijd:still?0:blink,dicht:e=>G.dicht(e,T(),blocks),prijs:c=>{const p=pay(c);return p?munten(p):'gratis'}})}

/* ---- movement ---- */
function tick(dt){if(!root||root.hidden)return;blink+=dt;if(!q('gps').hidden)drawGps();
 for(let i=tweens.length-1;i>=0;i--){const w=tweens[i];w.t+=dt*1000;const k=Math.min(1,w.t/w.ms);w.fn(k);if(k>=1){tweens.splice(i,1);w.ok()}}
 for(const m of marks)if(m.userData.ring){const s=1+.06*Math.sin(blink*4);m.userData.ring.scale.set(s,s,s)}
 for(const m of marks)if(m.userData.lb){const s=Math.max(1.3,Math.min(4.5,P._cam.position.distanceTo(m.position)/62));m.userData.lb.scale.set(4*s,2*s,1)}
 if(follow){const tg=follow.position.clone().add(new THREE.Vector3(0,2,0)),d=tg.sub(P._oc.target);P._oc.target.add(d.multiplyScalar(Math.min(1,dt*4)));const off=P._cam.position.clone().sub(P._oc.target);if(off.length()>34*M)off.setLength(34*M);P._cam.position.copy(P._oc.target).add(off)}
 else if(teams&&!moving){const me=T().pawn.position,dd=P._oc.target.clone().sub(me);dd.y=0;const ruim=P.vrij||45;if(dd.length()>ruim){const fix=dd.setLength(dd.length()-ruim);P._oc.target.sub(fix);P._cam.position.sub(fix)}}
 const c=P._cam.position,gy=P.hAt(c.x,c.z)+3;if(c.y<gy)c.y=gy;P.kijk&&(follow||!P._oc.enabled)&&P.kijk()}
const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
async function hop(p,a,b,h=1.5,ms=320){p.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
 await tween(still?1:ms,k=>{const v=a.clone().lerp(b,k);v.y=Math.max(a.y+(b.y-a.y)*k,P.hAt(v.x,v.z)+.5)+Math.sin(k*Math.PI)*h*M;p.position.copy(v);const s=1+.18*Math.sin(k*Math.PI);p.scale.set(PS/Math.sqrt(s),PS*s,PS/Math.sqrt(s))});
 await tween(still?1:110,k=>{const s=1-.22*Math.sin(k*Math.PI);p.scale.set(PS/Math.sqrt(s),PS*s,PS/Math.sqrt(s))})}
async function along(p,pts,ms,lean){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+pts[i].distanceTo(pts[i-1]));const Lt=cum.at(-1);
 await tween(still?1:ms,k=>{const d=ease(k)*Lt;let i=1;while(i<pts.length-1&&cum[i]<d)i++;const f=(d-cum[i-1])/((cum[i]-cum[i-1])||1);p.position.copy(pts[i-1].clone().lerp(pts[i],f));p.rotation.y=Math.atan2(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);p.rotation.x=lean||0})}
async function moveEdge(t,s){const a=t.pawn.position.clone(),b=P.pos[s.to].clone();b.y=Math.max(b.y,P.hAt(b.x,b.z))+.5;const ty=s.e.type,pts=[];
 if(ty==='taxi'){for(let i=0;i<=40;i++){const v=a.clone().lerp(b,i/40);v.y=i===40?b.y:P.hAt(v.x,v.z)+.5;pts.push(v)}await along(t.pawn,pts,3000)}
 else if(ty==='heli'){for(let i=0;i<=30;i++){const k=i/30,v=a.clone().lerp(b,k);v.y=a.y+(b.y-a.y)*k+Math.sin(k*Math.PI)*34*K;pts.push(v)}await along(t.pawn,pts,3200)}
 else if(ty==='lift'&&P.route&&P.route(s)){const r=P.route(s);r[0]=a;r.push(b.clone());await along(t.pawn,r,Math.min(5200,900+a.distanceTo(b)*22/K))}
 else if(ty==='lift'){for(let i=0;i<=30;i++){const k=i/30,v=a.clone().lerp(b,k);v.y=a.y+(b.y-a.y)*k+Math.sin(k*Math.PI)*1+(k>0&&k<1?2.1:0);pts.push(v)}await along(t.pawn,pts,Math.min(5200,900+a.distanceTo(b)*22/K))}
 else if(ty==='piste'){const ep=P.edgePts&&P.edgePts[s.e.id];if(ep&&ep.length>2){const n=ep.length;ep.forEach((q,i)=>{const nx=ep[Math.min(n-1,i+1)],pv=ep[Math.max(0,i-1)],dx=nx.x-pv.x,dz=nx.z-pv.z,l=Math.hypot(dx,dz)||1,k=i/(n-1),w=Math.sin(k*Math.PI*Math.max(2,Math.min(14,n/6)))*.6*M*Math.sin(k*Math.PI),v=q.clone();v.x+=-dz/l*w;v.z+=dx/l*w;v.y=P.hAt(v.x,v.z)+.5;pts.push(v)});pts[0].copy(a);pts.push(b.clone())}
  else{const dir=b.clone().sub(a).setY(0).normalize();for(let i=0;i<=40;i++){const k=i/40,v=a.clone().lerp(b,k),w=Math.sin(k*Math.PI*4)*.7*Math.sin(k*Math.PI);v.x+=-dir.z*w;v.z+=dir.x*w;v.y=P.hAt(v.x,v.z)+.5;pts.push(v)}}
  await along(t.pawn,pts,Math.min(3600,700+a.distanceTo(b)*14/K),.18)}
 else if(ty==='bus'&&P.route&&P.route(s)){const r=P.route(s).map(v=>{v.y=P.hAt(v.x,v.z)+.8;return v});r[0]=a;r[r.length-1]=b.clone();await along(t.pawn,r,Math.min(4200,800+a.distanceTo(b)*16/K))}
 else if(ty==='bus'){for(let i=0;i<=30;i++){const k=i/30,v=a.clone().lerp(b,k);v.y=P.hAt(v.x,v.z)+.8;pts.push(v)}await along(t.pawn,pts,Math.min(4200,800+a.distanceTo(b)*16/K))}
 else{// een pad met tussenpunten (via) wordt punt voor punt gelopen
  const v0=(s.e.via||[]).map(q=>P.toW(...q));if(s.to===s.e.from)v0.reverse();const lijn=P.route&&P.route(s),vp=[a,...(lijn?lijn.slice(1,-1):v0),b],cl=[0];for(let i=1;i<vp.length;i++)cl.push(cl[i-1]+vp[i].distanceTo(vp[i-1]));const langs=k=>{const d=k*cl.at(-1);let i=1;while(i<vp.length-1&&cl[i]<d)i++;return vp[i-1].clone().lerp(vp[i],(d-cl[i-1])/((cl[i]-cl[i-1])||1))};
  const n=Math.max(1,Math.round(cl.at(-1)/(5*K)));let p=a;for(let i=1;i<=n;i++){const qv=langs(i/n);qv.y=P.hAt(qv.x,qv.z)+.5;if(i===n)qv.copy(b);await hop(t.pawn,p,qv);p=qv}}
 t.pawn.rotation.x=0;await hop(t.pawn,t.pawn.position.clone(),b,.9,220)}
async function go(){if(!selTarget||moving)return;const t=T(),path=pathTo(selTarget),cost=pay(reach.best[selTarget][0]);moving=true;route=false;if(mode==='heli'){const c=t.cards.find(c=>c.id==='skill-helikopter');if(c)c.used=true;meld(`Team ${t.n} vloog met de helikopter naar ${nodeById(selTarget).name}.`)}
 if(mode==='taxi'){if(!taxi)t.boosts.taxi--;meld(`Team ${t.n} nam de sneeuwtaxi naar ${nodeById(selTarget).name}.`)}
 t.ev.bus+=path.filter(s=>s.e.type==='bus').length;
 ['pick','hint','skip','extra','kistBtn','gpsBtn','gps','cards'].forEach(k=>show(k,false));reach=null;drawMarks();P._oc.enabled=false;follow=t.pawn;if(cost)addCoins(t,-cost,true);
 for(const s of path){await moveEdge(t,s);if(!teams||T()!==t)return;t.at=s.to}
 await hop(t.pawn,t.pawn.position.clone(),idlePos(t),1.1,300);t.pawn.rotation.set(0,0,0);follow=null;P._oc.enabled=true;moving=false;const wasFree=mode==='free';mode='normal';arrive(wasFree)}
/* ---- aankomst: tegel-acties ---- */
function coinsUI(){const t=T();if(!t)return;q('cNum').textContent=t.coins;q('turbo').hidden=!t.turboNow;q('gCoins').textContent=munten(t.coins);{const n=Object.values(t.boosts).reduce((a,b)=>a+b,0);q('boostN').textContent=n?`Boosts ${n}`:'Boosts'}q('kistN').textContent=aantal(t)+' / 6';
 q('sb').innerHTML=teams.map(m=>`<span class="${m===t?'me':''}" title="${m.n}"><i style="background:${m.c}"></i>${m.n.split(' ')[0]} ${m.coins} · ${aantal(m)}/6</span>`).join('')}
function addCoins(t,n,quiet){const before=t.coins;t.coins=Math.max(0,t.coins+n);const d=t.coins-before;coinsUI();
 if(d||!quiet){const chip=q('cChip');chip.classList.remove('cbump');void chip.offsetWidth;chip.classList.add('cbump');
  if(d){const r=chip.getBoundingClientRect(),f=document.createElement('div');f.className='fly'+(d<0?' neg':'');f.textContent=(d>0?'+':'−')+Math.abs(d);f.style.left=(r.left+r.width/2-16)+'px';f.style.top=(r.bottom+4)+'px';root.append(f);setTimeout(()=>f.remove(),1500)}}
 return d}
function btn(txt,cls,fn){const b=document.createElement('button');b.textContent=txt;if(cls)b.className=cls;b.onclick=fn;q('aAct').append(b);return b}
function arriveDone(res){q('aAct').innerHTML='';const r=q('aRes');r.textContent=res||'';r.hidden=!res;if(q('arrive').hidden){q('aType').textContent='Beurt';q('aName').textContent=nodeById(T().at).name;q('aText').textContent='';show('arrive')}
 schatKnop();show('aEnd');show('cards');renderCards();q('aEnd').focus()}
// ligt de kist hier al open en bloot en heeft het team de sleutel, dan kan hij open
function schatKnop(){const t=T();if(kistHier(t)){if(t.stuk.sleutel)btn('Open de kist','go',openKist);else{const r=q('aRes');r.textContent+=(r.textContent?' ':'')+'De schatkist staat hier, maar jullie hebben de sleutel nog niet.';r.hidden=false}}}
function cardOpen(n,type,name,text){show('cards');q('aType').textContent=type;q('aName').textContent=name;q('aText').textContent=text;q('aAct').innerHTML='';q('aRes').hidden=true;show('aEnd',false);show('arrive')}
function arrive(free){const t=T(),n=nodeById(t.at),ty=n.type,note='';
 cardOpen(n,TNAME[ty]||'Aangekomen',n.name,(TACT[ty]||'')+note);
 if(ty==='graaf'){q('aText').textContent=kistHier(t)?'':kanGraven(t)?'Er ligt een houten kruis in de sneeuw. Is dit de goede plek? Mis graven kost jullie beurt'+(cfg.mis?` en ${munten(cfg.mis)}.`:'.'):schat.leeg.includes(plekHier(t).nr)?'Hier is al gegraven. De kuil is leeg.':'Hier kun je graven, maar daar is een '+naam('graaf').toLowerCase()+' voor nodig.';
  if(kanGraven(t)){btn('Nog niet','ghost',()=>arriveDone('Jullie graven nog niet.'));btn('Graaf hier','go',graafHier).focus()}else arriveDone('');return}
 const wheel={rad:'gewoon',kans_groen:'groen',kans_goud:'goud'}[ty];
 if(free&&!['skihut','loot','speciaal'].includes(ty)){q('aText').textContent='Na gratis stappen doet deze tegel niets.';rust('');return}
 if(wheel==='gewoon'&&t.kater&&G.skill(t)==='skill-huttenwirt'){t.kater=false;q('aText').textContent='Kater van de skihut: het rad levert jullie deze keer 0 op.';rust('');return}
 if(wheel){btn('Draai aan het rad','go',()=>spinWheel(wheel)).focus();return}
 if(ty==='speciaal'&&G.wijzeVan(n)==='lijst'){q('aText').textContent=`${G.SPELLEN[G.spelVan(n)].n}: elk team speelt één keer en krijgt een plek op de ranglijst.`;arriveDone('');lijstKnop(n);return}
 if(ty==='speciaal'){const S=G.SPELLEN[G.spelVan(n)];q('aText').textContent=`${S.n}: daag een team uit. De winnaar krijgt ${munten(cfg.bobPrijs)}.`;btn('Geen duel','ghost',()=>arriveDone('Jullie slaan het duel over.'));btn('Daag een team uit','go',()=>duel(n)).focus();return}
 if(ty==='loot'){if(opened.has(n.id)){q('aText').textContent='Deze lootbox is al open en leeg. Iemand was jullie voor.';arriveDone('');return}
  btn('Laten staan','ghost',()=>{meld(`Team ${t.n} liet de lootbox bij ${n.name} dicht.`);q('aText').textContent='Jullie laten hem dicht. Het volgende team dat hier komt mag kiezen.';arriveDone('')});
  btn('Openmaken','go',async()=>{const kan=Object.keys(BOOSTS).filter(k=>k!=='schild'||!t.boosts.schild),k=kan[Math.random()*kan.length|0],B=BOOSTS[k];opened.add(n.id);t.loots++;t.punten.loot++;t.boosts[k]=(t.boosts[k]||0)+1;meld(`Team ${t.n} opende een lootbox.`);
   const im=new Image();im.src=`spel/rad/i/${B.ic}.png`;im.alt='';im.style.cssText='width:min(260px,40vw);height:auto';show('arrive',false);await paneel(B.n+'!',B.d+(k==='schild'?' Hij werkt vanzelf.':' Gebruik hem in een volgende beurt, voordat jullie bewegen.'),im,['Bewaren']);
   show('arrive');q('aText').textContent='De lootbox is nu leeg voor iedereen.';arriveDone(`Boost gevonden: ${B.n}.`)}).focus();return}
 if(ty==='skihut'){if(t.huts.has(n.id)&&!inHut(t,n).length){q('aText').textContent='Hier hebben jullie alles al. Er is geen nieuwe opdracht.';naHut(n,'');return}
  const {v,wie}=vraagVoor(t);q('aText').innerHTML='';if(wie){q('aType').textContent='Skihut, een vraag over '+wie}
  const qq=document.createElement('div');qq.className='q';qq.textContent=v;const ph=document.createElement('div');ph.className='ph';ph.textContent=wie?`Voorbeeldvraag. De echte vragen over ${wie} komen later.`:'Voorbeeldvraag. De echte persoonsvragen komen later.';q('aText').append(qq,ph);
  const done=async ok=>{const eerste=!teams.some(m=>m.huts.has(n.id)),berg=G.bergVan(n);t.huts.add(n.id);if(eerste)t.ev.hutEerste=berg;t.ev.hutGoed=ok;t.punten.hut+=ok?3:1;const hw=G.skill(t)==='skill-huttenwirt';if(hw)t.kater=true;const g=(ok?cfg.hutGoed:cfg.hutFout)+(hw?1:0);addCoins(t,g);
   const rest=inHut(t,n),nieuw=!ok&&cfg.hutFoutStuk==='nee'?[]:cfg.hutStukken==='een'?rest.slice(0,1):rest;nieuw.forEach(k=>t.stuk[k]=true);coinsUI();meld(`Team ${t.n} deed de opdracht in ${n.name} (${aantal(t)}/6 schatstukken).`);show('arrive',false);
   for(const k of nieuw.filter(k=>'xyz'.includes(k)))await signaal(t,k);if(!teams)return;
   const los=nieuw.filter(k=>!'xyz'.includes(k));if(los.length)await paneel(ok?'Goed! De hüttenwirt geeft jullie…':'Niet goed, maar jullie krijgen toch…','Bewaar het goed. Je vindt het terug onder het kistje rechtsonder.',stukken(t,los),['Bewaren']);
   const nog=inHut(t,n).length?kanBlijven(t)?' Hier ligt nog een schatstuk. Blijf volgende beurt hier voor nog een opdracht, of kom later terug.':' Hier ligt nog een schatstuk. Kom later terug voor een nieuwe opdracht.':'';
   show('arrive');naHut(n,(ok?`Goed! +${munten(g)}.`:`Helaas. Troostprijs: +${munten(g)}.`)+nog)};
  btn('Fout','ghost',()=>done(false));btn('Goed beantwoord','go',()=>done(true)).focus();return}
 rust('')}
/* ---- minigames: altijd team tegen team. Het spel zelf draait op de tv of een ander scherm, hier kies je de tegenstander en tik je de winnaar aan ---- */
async function duel(n){const t=T(),k=G.spelVan(n),S=G.SPELLEN[k],kaart=m=>({label:'Team '+m.n,src:'spel/teams/'+m.f+'.jpg',wide:true}),anderen=teams.filter(m=>m!==t),klaar=()=>q('choice').classList.remove('bob');show('arrive',false);show('cards',false);if(k==='bobbaan')q('choice').classList.add('bob');
 for(;;){const i=await pickOne('Wie dagen jullie uit?',`${S.n}: de winnaar krijgt ${munten(cfg.bobPrijs)}. De verliezer krijgt niets.`,[...anderen.map(kaart),{label:'Toch geen duel'}]),m=anderen[i];
  if(!m){klaar();if(n.type==='skihut'){show('arrive');naHut(n,'')}else arrive();return}
  for(;;){const d=document.createElement('div');d.className='duo';d.innerHTML=[[t,'#d9574a',S.links],[m,'#5b8fd6',S.rechts]].map(([x,kl,p])=>`<figure style="--k:${kl}"><img src="spel/teams/${x.f}.jpg" alt=""><figcaption>Team ${x.n}${p?`<small>${p}</small>`:''}</figcaption></figure>`).join('<b>tegen</b>')+(S.url?`<div class="lk">${S.url.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</div>`:'');
   if(await paneel(S.n,S.klaar?S.hoe:S.hoe+' Deze minigame is nog niet klaar. Kies voorlopig zelf hoe jullie strijden en tik daarna de winnaar aan.',d,['Andere tegenstander',S.klaar?'Het spel is klaar':'We hebben een winnaar'])===0)break;
   const w=[t,m][await pickOne('Wie heeft gewonnen?','Tik op het team dat heeft gewonnen.',[kaart(t),kaart(m),{label:'Nog niet klaar'}])];if(!w)continue;
   if(await paneel(`Team ${w.n} wint!`,`Klopt dat? Dan krijgt team ${w.n} ${munten(cfg.bobPrijs)}.`,null,['Nee, terug','Ja, dat klopt'])===0)continue;
   klaar();if(w===t)addCoins(t,cfg.bobPrijs);else{w.coins+=cfg.bobPrijs;coinsUI()}
   // geheime kaarten: Bobbaan-held en Rodelkoning tellen aan het eind van de eigen beurt, Uitdager meteen
   if(k==='bobbaan')w.bobHeld=true;if(k==='rodelbaan'&&w===t)t.rodelHeld=true;let extra='';const u=t.cards.find(c=>c.id==='secret-uitdager'&&!c.used);
   if(u&&w===t&&aantal(m)&&aantal(m)===Math.max(...anderen.map(aantal))){const g=Math.min(3,m.coins);m.coins-=g;addCoins(t,g);u.used=true;t.punten.ster+=2;extra=` Uitdager gelukt: ${munten(g)} van team ${m.n} en 2 punten.`}
   meld(`${S.n}: team ${w.n} won van team ${(w===t?m:t).n} en kreeg ${munten(cfg.bobPrijs)}.`);show('arrive');q('aText').textContent=`Team ${t.n} tegen team ${m.n}.`;arriveDone(`Team ${w.n} wint: +${munten(cfg.bobPrijs)}.`+extra);return}}}
// tegel zonder actie: de graafknop moet blijven staan
function rust(res){const g=kanGraven(T());arriveDone(res);if(g)btn('Graaf hier','ghost',graafHier)}
// een skihut met een minigame erbij: na de opdracht mag je ook nog een team uitdagen
function naHut(n,res){arriveDone(res);if(!G.spelVan(n))return;if(G.wijzeVan(n)==='lijst')lijstKnop(n);else btn('Speel ook de minigame','go',()=>duel(n))}
/* ---- ranglijst: elk team speelt de minigame één keer, voert de score in en krijgt een plek tussen de teams die er al waren. De beloning volgt uit die plek ---- */
const berg=n=>n.name.replace(/^Skihut /,''),gespeeld=n=>(lijsten[n.id]||[]).some(r=>r.n===T().n);
function lijstKnop(n){if(gespeeld(n))btn('Bekijk de ranglijst','ghost',async()=>{show('arrive',false);await paneel('Ranglijst '+berg(n),'Elk team speelt hier één keer.',lijstTabel(n),['Sluiten']);show('arrive')});else btn('Speel de minigame','go',()=>lijstSpel(n))}
function lijstTabel(n){const l=[...(lijsten[n.id]||[])].sort((a,b)=>b.score-a.score),o=document.createElement('ol');o.className='rl';if(!l.length)o.innerHTML='<li class="leeg">Nog geen team heeft hier gespeeld.</li>';
 for(const r of l){const t=teams.find(x=>x.n===r.n)||{},li=document.createElement('li');li.style.setProperty('--t',t.c||'#b98f4a');if(r.n===T().n)li.className='ik';li.innerHTML=`<b>${G.plekOp(l,r.score)}</b><img src="spel/teams/${t.f}.jpg" alt=""><span>Team ${r.n}</span><em>${String(r.score).replace('.',',')}</em>`;o.append(li)}return o}
async function lijstSpel(n){const t=T(),S=G.SPELLEN[G.spelVan(n)],l=lijsten[n.id]=lijsten[n.id]||[],terug=()=>{show('arrive');lijstKnop(n)};show('arrive',false);show('cards',false);[...q('aAct').children].forEach(b=>{if(b.textContent==='Speel de minigame')b.remove()});let oud='',fout='';
 const pr=[1,2,3,4].map(p=>G.lijstPrijs(cfg,p));
 if(await paneel('Ranglijst '+berg(n),`${S.hoe}${S.klaar?'':' Kies voorlopig zelf een spel met een score.'} Munten voor plek 1 tot en met 4: ${pr[0]}, ${pr[1]}, ${pr[2]} en ${pr[3]}.`,lijstTabel(n),['Toch niet','Score invoeren'])===0){terug();return}
 for(;;){const d=document.createElement('div');d.className='sc';d.innerHTML='<input type="text" inputmode="decimal" autocomplete="off" maxlength="7" placeholder="Score" aria-label="Score"><p role="alert"></p>';const i=d.firstChild;i.value=oud;d.lastChild.textContent=fout;
  const p=paneel('Welke score heeft team '+t.n+'?','Een hogere score is beter.',d,['Toch niet','Verder']);i.focus();i.oninput=()=>d.lastChild.textContent='';i.onkeydown=e=>{if(e.key==='Enter')q('chO').querySelector('.vl button:last-child').click()};
  if(await p===0){terug();return}oud=i.value.trim();const s=oud===''?NaN:+oud.replace(',','.');if(!Number.isFinite(s)||s<0){fout='Vul een getal in, bijvoorbeeld 45.';continue}fout='';
  if(await paneel(`Score ${oud}`,`Klopt dat? Elk team speelt hier maar één keer.`,null,['Nee, terug','Ja, dat klopt'])===0)continue;
  const plek=G.plekOp(l,s),g=G.lijstPrijs(cfg,plek);l.push({n:t.n,score:s});addCoins(t,g);
  meld(`Ranglijst ${berg(n)}: team ${t.n} staat met ${oud} op plek ${plek}.`);
  await paneel(`Plek ${plek} van ${l.length}!`,`Team ${t.n} krijgt ${munten(g)}.`,lijstTabel(n),['Verder']);
  show('arrive');arriveDone(`Plek ${plek} op de ranglijst: +${munten(g)}.`);lijstKnop(n);return}}
async function spinWheel(k){const t=T();show('arrive',false);show('cards',false);const o=await window.Rad.spin(k,t.n);show('cards');
 if(o.coins===0&&k==='gewoon'&&G.skill(t)==='skill-freerider'){const d=addCoins(t,-1);show('arrive');arriveDone('Niets deze keer.'+(d?' Als Freerider leveren jullie ook nog 1 munt in.':''));return}
 if(o.coins!=null){const d=addCoins(t,o.coins);show('arrive');arriveDone(o.coins<0?(d?`${o.t}: ${d} ${d===-1?'munt':'munten'}.`:`${o.t}, maar jullie hadden niets meer om in te leveren.`):o.coins?`${o.t}!`:'Niets deze keer.');return}
 if(o.turbo){t.turbo=true;show('arrive');arriveDone('Bobslee-turbo! Volgende beurt is elke munt 2 stappen waard, en mogen jullie 2× zo ver.');return}
 if(o.steps){freeSteps=o.steps;mode='free';show('arrive',false);show('cards');planRoute();return}
 if(o.secret){await swapSecret(t,o.secret);show('arrive');renderCards();arriveDone(o.secret==='blind'?'Secret gewisseld. Bekijk de nieuwe kaart linksonder.':'Nieuwe secret gekozen. Bekijk hem linksonder.');return}
 if(o.skill){const r=await swapSkill(t,o.skill);show('arrive');renderCards();arriveDone(r);return}
 show('arrive');arriveDone(o.t)}
function pickOne(title,text,opts){return new Promise(ok=>{q('chT').textContent=title;q('chP').textContent=text;const box=q('chO');box.className='opts';box.innerHTML='';
 opts.forEach((o,i)=>{const b=document.createElement('button');b.innerHTML=(o.img||o.src?`<img src="${o.src||'spel/kaarten/'+o.img}" alt="" class="${o.wide?'wide':''}">`:'')+`<span></span>`;b.querySelector('span').textContent=o.label;b.setAttribute('aria-label',o.label);b.onclick=()=>{show('choice',false);ok(i)};box.append(b)});
 show('choice');box.querySelector('button')?.focus()})}
function draw1(){if(!deck.length){deck=shuffle(discard.filter(c=>!c.done),Date.now()%99991+3);discard=discard.filter(c=>c.done)}return deck.shift()}
async function swapSecret(t,how){const mine=t.cards.filter(c=>c.kind==='secret');if(!mine.length)return;
 const i=mine.length===1?0:await pickOne('Welke secret leggen jullie af?','Verplicht: kies 1 van jullie 2 secrets. Wat jullie ermee verdienden, houden jullie.',mine.map(c=>({label:c.titel+(c.used?' (gespeeld)':''),img:c.afbeelding})));
 const old=mine[i];discard.push(old);let nw;
 if(how==='kies3'){const three=[draw1(),draw1(),draw1()].filter(Boolean);if(!three.length)return;const k=await pickOne('Kies je nieuwe secret','Trek 3, kies er 1. De andere gaan onderop de stapel.',three.map(c=>({label:c.titel,img:c.afbeelding})));nw=three[k];three.forEach((c,j)=>{if(j!==k)deck.push(c)})}
 else nw=draw1();
 if(nw){nw={...nw,used:false};t.cards[t.cards.indexOf(old)]=nw}}
async function swapSkill(t,how){const si=t.cards.findIndex(c=>c.kind==='skill');if(si<0)return 'Jullie hebben geen skill om te ruilen.';const mine=t.cards[si];
 if(how==='pot'&&pot.length){const j=Math.random()*pot.length|0,nw=pot[j];pot[j]=mine;t.cards[si]=nw;return `Skill gewisseld uit de pot: ${nw.naam}.`}
 const others=teams.filter(m=>m!==t&&m.cards.some(c=>c.kind==='skill'));if(!others.length)return 'Geen ander team om mee te ruilen.';
 const k=await pickOne('Met welk team ruilen jullie je skill?','Jullie krijgen hun skill-pas, zij krijgen de jouwe.',others.map(m=>{const c=m.cards.find(c=>c.kind==='skill');return {label:'Team '+m.n+': '+c.naam,img:c.afbeelding,wide:true}}));
 const m=others[k],mi=m.cards.findIndex(c=>c.kind==='skill'),theirs=m.cards[mi];m.cards[mi]=mine;t.cards[si]=theirs;return `Skill geruild met team ${m.n}: jullie hebben nu ${theirs.naam}.`}

function wire(){
 q('kistBtn').onclick=()=>{if(!moving)openKoffer()};q('boostBtn').onclick=openBoosts;q('vPlay').onclick=()=>viewerCard&&speelKaart(viewerCard);q('stop2').onclick=()=>{if(moving)return;ruimOp();drawMarks();startMenu()};
 q('start').onclick=()=>{show('handoff',false);startTurn()};
 q('pCancel').onclick=()=>{selTarget=null;show('pick',false);show('hint');q('gGo').disabled=true;drawMarks()};
 q('pGo').onclick=go;q('gpsBtn').onclick=openGps;q('gBack').onclick=()=>{if(sein){seinKlaar&&seinKlaar();return}show('gps',false);q('gpsBtn').focus()};q('gGo').onclick=()=>{show('gps',false);go()};
 q('gIn').onclick=()=>zoomGps(1.4);q('gOut').onclick=()=>zoomGps(1/1.4);q('gMe').onclick=gpsMij;q('gAll').onclick=gpsAlles;
 q('skip').onclick=()=>{if(moving)return;mode='normal';reach=null;selTarget=null;drawMarks();['skip','hint','pick','gpsBtn','gps','kistBtn'].forEach(k=>show(k,false));arriveDone('Gratis stappen overgeslagen.')};
 q('aEnd').onclick=eindBeurt;
 q('vClose').onclick=()=>{show('viewer',false)};q('vFlip').onclick=()=>{viewerBack=!viewerBack;q('vImg').src='spel/kaarten/'+(viewerBack?KAART.achterkant:viewerCard.afbeelding);q('vFlip').textContent=viewerBack?'Voorkant':'Achterkant'};
 q('viewer').addEventListener('click',e=>{if(e.target===q('viewer'))show('viewer',false)});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&root&&!root.hidden){if(!q('viewer').hidden)show('viewer',false);else if(!q('gps').hidden&&!sein)show('gps',false)}});
 // één vinger schuift de kaart, twee vingers zoomen
 const c=q('gmap'),vingers=new Map();let d=null,mv=0,knijp=null;const maat=()=>c.getBoundingClientRect().width/700;
 const afstand=()=>{const [a,b]=[...vingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])||1};
 c.addEventListener('pointerdown',e=>{vingers.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);if(vingers.size===2){knijp=[afstand(),gv.s];d=null;mv=99}else{d=[e.clientX,e.clientY,gv.x,gv.y];mv=0}});
 c.addEventListener('pointermove',e=>{if(!vingers.has(e.pointerId))return;vingers.set(e.pointerId,[e.clientX,e.clientY]);if(knijp&&vingers.size===2){gv.s=knijp[1];zoomGps(afstand()/knijp[0]);return}
  if(!d)return;const k=gv.s*maat(),dx=e.clientX-d[0],dy=e.clientY-d[1];mv=Math.max(mv,Math.hypot(dx,dy));gv.x=d[2]-dx/k;gv.y=d[3]-dy/k;drawGps()});
 const los=e=>{vingers.delete(e.pointerId);if(vingers.size<2)knijp=null};c.addEventListener('pointercancel',e=>{los(e);d=null});c.addEventListener('pointerup',los);
 c.addEventListener('pointerup',e=>{if(d&&mv<8&&reach&&!sein){const r=c.getBoundingClientRect(),sx=(e.clientX-r.left)*c.width/r.width,sy=(e.clientY-r.top)*c.height/r.height;let best=null,bd=1e9;
   for(const id of Object.keys(reach.best)){const n=nodeById(id),[x,y]=g2s(...gx(n.lat,n.lon)),dd=Math.hypot(x-sx,y-sy);if(dd<bd){bd=dd;best=id}}if(best&&bd<44*DPR())choose(best)}d=null});
 c.addEventListener('wheel',e=>{e.preventDefault();zoomGps(e.deltaY>0?1/1.12:1.12)},{passive:false});
 addEventListener('resize',()=>{if(root&&!q('gps').hidden){sizeGps();drawGps()}})}
window.Play={open,close,hervat:laadStand,get wacht(){return !!(root&&!root.hidden&&teams&&!q('handoff').hidden)},kies:choose,ga:go,replan:planRoute,get stand(){return {hutOpen:n=>!T().huts.has(n.id)||inHut(T(),n).length>0,teams,turn,round,reach,schat,blocks,mode,moving,klaar,cfg,L,opened,T:teams&&T()}}};
})();
