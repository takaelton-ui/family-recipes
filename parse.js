// Turns loose recipe text (English or Dutch) into a structured recipe,
// and suggests the ingredient name in the other language.
(function (root) {
  'use strict';

  // English | Dutch, in the form you would write on a shopping list.
  const WORDS = `
apple|appel;apples|appels;apple juice|appelsap;apricots|abrikozen;artichoke|artisjok;asparagus|asperges;aubergine|aubergine;eggplant|aubergine;avocado|avocado;
bacon|spek;bacon strips|ontbijtspek;bacon cubes|spekblokjes;baking powder|bakpoeder;baking soda|zuiveringszout;bicarbonate of soda|zuiveringszout;balsamic vinegar|balsamicoazijn;banana|banaan;bananas|bananen;barley|gerst;basil|basilicum;basmati rice|basmatirijst;bay leaf|laurierblad;bay leaves|laurierblaadjes;beans|bonen;bean sprouts|taugé;beef|rundvlees;beef stock|runderbouillon;beef stock cube|runderbouillonblokje;minced beef|rundergehakt;ground beef|rundergehakt;beef mince|rundergehakt;beer|bier;beetroot|rode biet;bell pepper|paprika;red bell pepper|rode paprika;red pepper|rode paprika;green bell pepper|groene paprika;green pepper|groene paprika;yellow bell pepper|gele paprika;yellow pepper|gele paprika;black beans|zwarte bonen;black pepper|zwarte peper;blackberries|bramen;blueberries|blauwe bessen;bread|brood;bread flour|broodmeel;breadcrumbs|paneermeel;broad beans|tuinbonen;broccoli|broccoli;brown beans|bruine bonen;brown rice|zilvervliesrijst;brown sugar|bruine suiker;brussels sprouts|spruitjes;butter|boter;unsalted butter|ongezouten boter;buttermilk|karnemelk;butternut squash|flespompoen;button mushrooms|champignons;
cabbage|kool;white cabbage|witte kool;red cabbage|rode kool;pointed cabbage|spitskool;savoy cabbage|savooiekool;capers|kappertjes;cardamom|kardemom;carrot|wortel;carrots|wortels;cashew nuts|cashewnoten;cashews|cashewnoten;cassava|cassave;cauliflower|bloemkool;cayenne pepper|cayennepeper;celeriac|knolselderij;celery|bleekselderij;cheese|kaas;grated cheese|geraspte kaas;cherries|kersen;cherry tomatoes|kerstomaatjes;chestnuts|kastanjes;chicken|kip;whole chicken|hele kip;chicken breast|kipfilet;chicken fillet|kipfilet;chicken thighs|kippendijen;chicken thigh fillet|kipdijfilet;chicken legs|kippenbouten;chicken drumsticks|kippenpoten;chicken wings|kippenvleugels;chicken stock|kippenbouillon;chicken stock cube|kippenbouillonblokje;chickpeas|kikkererwten;chicory|witlof;chilli|chilipeper;chili|chilipeper;chilli pepper|chilipeper;red chilli|rode peper;chilli flakes|chilivlokken;chilli powder|chilipoeder;chili powder|chilipoeder;chives|bieslook;chocolate|chocolade;dark chocolate|pure chocolade;milk chocolate|melkchocolade;white chocolate|witte chocolade;cinnamon|kaneel;ground cinnamon|gemalen kaneel;cinnamon stick|kaneelstokje;cloves|kruidnagels;ground cloves|gemalen kruidnagel;cocoa powder|cacaopoeder;cocoa|cacao;coconut|kokosnoot;coconut milk|kokosmelk;coconut oil|kokosolie;desiccated coconut|geraspte kokos;cod|kabeljauw;coffee|koffie;coriander|koriander;fresh coriander|verse koriander;cilantro|verse koriander;ground coriander|gemalen koriander;coriander seeds|korianderzaad;corn|mais;sweetcorn|mais;cornflour|maizena;cornstarch|maizena;cornmeal|maismeel;maize meal|maismeel;courgette|courgette;zucchini|courgette;couscous|couscous;cranberries|cranberry's;cream|room;whipping cream|slagroom;double cream|slagroom;heavy cream|slagroom;cooking cream|kookroom;sour cream|zure room;creme fraiche|crème fraîche;cream cheese|roomkaas;cucumber|komkommer;cumin|komijn;ground cumin|gemalen komijn;cumin seeds|komijnzaad;curry powder|kerriepoeder;curry paste|currypasta;custard powder|custardpoeder;curly kale|boerenkool;kale|boerenkool;
dates|dadels;dill|dille;dried yeast|gedroogde gist;duck breast|eendenborst;
egg|ei;eggs|eieren;egg yolk|eidooier;egg yolks|eidooiers;egg white|eiwit;egg whites|eiwitten;
fennel|venkel;fennel seeds|venkelzaad;fenugreek|fenegriek;feta|feta;figs|vijgen;fish|vis;fish sauce|vissaus;fish stock|visbouillon;flour|bloem;plain flour|tarwebloem;all-purpose flour|tarwebloem;self-raising flour|zelfrijzend bakmeel;wholemeal flour|volkorenmeel;french beans|sperziebonen;
garam masala|garam masala;garlic|knoflook;garlic clove|teentje knoflook;garlic cloves|teentjes knoflook;garlic powder|knoflookpoeder;gelatine|gelatine;gherkins|augurken;ginger|gember;fresh ginger|verse gember;ground ginger|gemalen gember;ginger powder|gemberpoeder;goat cheese|geitenkaas;goat meat|geitenvlees;golden syrup|schenkstroop;gouda cheese|goudse kaas;grapes|druiven;green beans|sperziebonen;greek yoghurt|griekse yoghurt;greek yogurt|griekse yoghurt;groundnut oil|arachideolie;
ham|ham;hazelnuts|hazelnoten;herring|haring;honey|honing;horseradish|mierikswortel;
ice cream|roomijs;icing sugar|poedersuiker;powdered sugar|poedersuiker;
jam|jam;
ketchup|ketchup;kidney beans|kidneybonen;kiwi|kiwi;
lamb|lamsvlees;lamb chops|lamskoteletten;minced lamb|lamsgehakt;leg of lamb|lamsbout;leek|prei;leeks|prei;lemon|citroen;lemons|citroenen;lemon juice|citroensap;lemon zest|citroenrasp;lemongrass|citroengras;lentils|linzen;red lentils|rode linzen;green lentils|groene linzen;brown lentils|bruine linzen;lettuce|sla;lime|limoen;limes|limoenen;lime juice|limoensap;linseed|lijnzaad;liver|lever;
macaroni|macaroni;mackerel|makreel;mango|mango;maple syrup|ahornsiroop;margarine|margarine;marjoram|marjolein;mascarpone|mascarpone;mayonnaise|mayonaise;milk|melk;whole milk|volle melk;semi-skimmed milk|halfvolle melk;minced meat|gehakt;mince|gehakt;mixed mince|half-om-halfgehakt;mint|munt;mozzarella|mozzarella;mushroom|champignon;mushrooms|champignons;mussels|mosselen;mustard|mosterd;mustard seeds|mosterdzaad;
noodles|noedels;nutmeg|nootmuskaat;nuts|noten;
oats|havermout;rolled oats|havermout;oil|olie;okra|okra;olive oil|olijfolie;olives|olijven;black olives|zwarte olijven;green olives|groene olijven;onion|ui;onions|uien;red onion|rode ui;red onions|rode uien;onion powder|uienpoeder;spring onion|lente-ui;spring onions|lente-uitjes;orange|sinaasappel;oranges|sinaasappels;orange juice|sinaasappelsap;oregano|oregano;oxtail|ossenstaart;
paprika|paprikapoeder;paprika powder|paprikapoeder;smoked paprika|gerookt paprikapoeder;parmesan|parmezaanse kaas;parmesan cheese|parmezaanse kaas;parsley|peterselie;parsnip|pastinaak;pasta|pasta;peach|perzik;peaches|perziken;peanut butter|pindakaas;peanuts|pinda's;pear|peer;pears|peren;peas|doperwten;frozen peas|diepvrieserwten;split peas|spliterwten;pecans|pecannoten;pepper|peper;peppercorns|peperkorrels;pesto|pesto;pickles|augurken;pineapple|ananas;pine nuts|pijnboompitten;pizza dough|pizzadeeg;plantain|bakbanaan;plums|pruimen;pomegranate|granaatappel;pork|varkensvlees;pork belly|buikspek;pork chops|varkenskarbonades;pork ribs|spareribs;pork tenderloin|varkenshaas;minced pork|varkensgehakt;potato|aardappel;potatoes|aardappelen;floury potatoes|kruimige aardappelen;waxy potatoes|vastkokende aardappelen;potato starch|aardappelzetmeel;prawns|garnalen;shrimp|garnalen;puff pastry|bladerdeeg;shortcrust pastry|kruimeldeeg;filo pastry|filodeeg;pumpkin|pompoen;pumpkin seeds|pompoenpitten;
quinoa|quinoa;quark|kwark;
radish|radijs;radishes|radijsjes;raisins|rozijnen;raspberries|frambozen;red wine|rode wijn;red wine vinegar|rode wijnazijn;rhubarb|rabarber;rice|rijst;risotto rice|risottorijst;rice noodles|rijstnoedels;rice vinegar|rijstazijn;ricotta|ricotta;rocket|rucola;arugula|rucola;rosemary|rozemarijn;rum|rum;rye flour|roggemeel;
saffron|saffraan;sage|salie;salt and pepper|zout en peper;salt and freshly ground black pepper|zout en versgemalen zwarte peper;salmon|zalm;smoked salmon|gerookte zalm;salt|zout;sea salt|zeezout;sardines|sardines;sauerkraut|zuurkool;sausage|worst;sausages|worstjes;smoked sausage|rookworst;sesame oil|sesamolie;sesame seeds|sesamzaad;shallot|sjalot;shallots|sjalotten;soy sauce|sojasaus;sweet soy sauce|ketjap manis;spaghetti|spaghetti;spinach|spinazie;star anise|steranijs;steak|biefstuk;stewing beef|stoofvlees;braising steak|sudderlappen;stock|bouillon;stock cube|bouillonblokje;stock cubes|bouillonblokjes;strawberries|aardbeien;sugar|suiker;caster sugar|fijne suiker;granulated sugar|kristalsuiker;vanilla sugar|vanillesuiker;sultanas|rozijnen;sunflower oil|zonnebloemolie;sunflower seeds|zonnebloempitten;swede|koolraap;sweet potato|zoete aardappel;sweet potatoes|zoete aardappelen;swiss chard|snijbiet;sweet chilli sauce|zoete chilisaus;
tarragon|dragon;tea|thee;thyme|tijm;dried thyme|gedroogde tijm;fresh thyme|verse tijm;tofu|tofu;tomato|tomaat;tomatoes|tomaten;tinned tomatoes|tomaten in blik;canned tomatoes|tomaten in blik;chopped tomatoes|tomatenblokjes;sun-dried tomatoes|zongedroogde tomaten;tomato paste|tomatenpuree;tomato puree|tomatenpuree;passata|gezeefde tomaten;tortilla wraps|tortillawraps;wraps|wraps;tuna|tonijn;turkey|kalkoen;turmeric|kurkuma;turnip|raap;turnips|rapen;
vanilla|vanille;vanilla extract|vanille-extract;vanilla pod|vanillestokje;veal|kalfsvlees;vegetable oil|plantaardige olie;vegetable stock|groentebouillon;vegetable stock cube|groentebouillonblokje;vegetables|groenten;vermicelli|vermicelli;vinegar|azijn;white vinegar|witte azijn;apple cider vinegar|appelazijn;white wine vinegar|witte wijnazijn;
walnuts|walnoten;water|water;boiling water|kokend water;warm water|warm water;lukewarm water|lauw water;warm milk|warme melk;watermelon|watermeloen;white beans|witte bonen;white pepper|witte peper;white wine|witte wijn;white fish|witvis;whitefish|witvis;worcestershire sauce|worcestersaus;
yeast|gist;dry yeast|droge gist;instant yeast|instantgist;fresh yeast|verse gist;yoghurt|yoghurt;yogurt|yoghurt;yam|yam;mixed spice|speculaaskruiden;herbs|kruiden;mixed herbs|gemengde kruiden;italian herbs|italiaanse kruiden;stir-fry vegetables|roerbakgroenten;soup vegetables|soepgroenten;sambal|sambal;chutney|chutney;
edamame|edamame;sprouts|kiemgroente;mixed greens|gemengde sla;broccolini|bimi;pak choi|paksoi;roasted red pepper|gegrilde paprika;chinese broccoli|chinese broccoli;coleslaw|coleslaw;honeydew melon|honingmeloen;pandan leaves|pandanblad;anise seed|anijszaad;chaat masala|chaat masala;dried fenugreek leaves|gedroogde fenegriekblaadjes;black peppercorns|zwarte peperkorrels;dukkah|dukkah;dry rub|droge rub;southwest seasoning|tex-mexkruiden;kashmiri chilli powder|kashmiri chilipoeder;pink curing salt|nitrietzout;liquid smoke|liquid smoke;ranch dressing mix|ranchdressingkruiden;aleppo pepper|aleppopeper;sea bass|zeebaars;redfish fillets|roodbaarsfilet;anchovies|ansjovis;cacao powder|cacaopoeder;granola|granola;urad dal|urad dal (zwarte linzen);israeli couscous|parelcouscous;glass noodles|glasnoedels;glutinous rice|kleefrijst;whole wheat tortilla|volkoren tortillawrap;french loaf|stokbrood;buns|broodjes;pita bread|pitabroodjes;hemp seeds|hennepzaad;brazil nuts|paranoten;white balsamic vinegar|witte balsamicoazijn;ranch dressing|ranchdressing;sriracha|sriracha;barbecue sauce|barbecuesaus;tabasco|tabasco;thai seasoning sauce|thaise kruidensaus;chipotle peppers in adobo|chipotlepepers in adobo;ginger syrup|gembersiroop;tomato passata|gezeefde tomaten;vegetable broth|groentebouillon;green chillies in a tin|groene pepers in blik;sparkling water|bruiswater;ice cubes|iJsblokjes;cognac|cognac;dry cider|droge cider;coconut water|kokoswater;pomegranate juice|granaatappelsap;pineapple juice|ananassap;ginger beer|gemberbier;soy milk|sojamelk;coconut yogurt|kokosyoghurt;firm tofu|stevige tofu;smoked tofu|gerookte tofu;plant-based mince|vegetarisch gehakt;spare ribs|spareribs;ground sirloin|mager rundergehakt;tandoori masala|tandoori masala;ras el hanout|ras el hanout;chia seeds|chiazaad;ground flaxseed|gemalen lijnzaad;almond milk|amandelmelk;frozen edamame|edamame;edamame beans|edamame;microgreens|kiemgroente;green salad|gemengde sla;salad greens|gemengde sla;broccolini spears|bimi;bok choy|paksoi;roasted red peppers|gegrilde paprika;gai lan|chinese broccoli;anise seeds|anijszaad;aniseed|anijszaad;kasturi methi|gedroogde fenegriekblaadjes;kasoori methi|gedroogde fenegriekblaadjes;bbq rub|droge rub;ap rub|droge rub;southwestern seasoning|tex-mexkruiden;kashmiri chili powder|kashmiri chilipoeder;kashmiri red chili powder|kashmiri chilipoeder;curing salt|nitrietzout;aleppo chilli flakes|aleppopeper;aleppo red pepper flakes|aleppopeper;aleppo pepper flakes|aleppopeper;redfish|roodbaarsfilet;striped bass|roodbaarsfilet;anchovy fillets|ansjovis;anchovy|ansjovis;urad dal sabut|urad dal (zwarte linzen);whole black lentils|urad dal (zwarte linzen);pearl couscous|parelcouscous;dried glass noodles|glasnoedels;raw glutinous rice|kleefrijst;baguette|stokbrood;bread rolls|broodjes;burger buns|broodjes;pita|pitabroodjes;pitas|pitabroodjes;rounds of pita|pitabroodjes;hemp hearts|hennepzaad;white balsamic|witte balsamicoazijn;bbq sauce|barbecuesaus;barbeque sauce|barbecuesaus;bbq-sauce|barbecuesaus;thai seasoning|thaise kruidensaus;chipotle peppers in adobo sauce|chipotlepepers in adobo;chipotle peppers|chipotlepepers in adobo;low-sodium vegetable broth|groentebouillon;diced hatch green chiles|groene pepers in blik;hatch green chiles|groene pepers in blik;chilled seltzer|bruiswater;seltzer|bruiswater;club soda|bruiswater;ice|iJsblokjes;ice cube|iJsblokjes;brandy|cognac;good-quality dry cider|droge cider;ginger ale|gemberbier;soya milk|sojamelk;unsweetened plain soymilk|sojamelk;soymilk|sojamelk;coconut yoghurt|kokosyoghurt;extra firm tofu|stevige tofu;extra-firm tofu|stevige tofu;tahoe|stevige tofu;plant-based meat substitute|vegetarisch gehakt;ribs|spareribs;stir-fry medley|roerbakgroenten;brussel sprouts|spruitjes;asparagus spears|asperges;cayenne|cayennepeper;pepitas|pompoenpitten;chia|chiazaad;chia seed|chiazaad;ground flax seeds|gemalen lijnzaad;rajma|kidneybonen;red kidney beans|kidneybonen;
chickpea flour|kikkererwtenmeel;gram flour|kikkererwtenmeel;besan|kikkererwtenmeel;palm sugar|palmsuiker;shaved palm sugar|palmsuiker;grated palm sugar|palmsuiker;almond butter|amandelpasta;natural almond butter|amandelpasta;strawberry jam|aardbeienjam;garlic confit|gekonfijte knoflook;halloumi|halloumi;halloumi cheese|halloumi;raclette cheese|raclettekaas;swiss cheese|emmentaler;kaffir lime leaves|limoenblad;lime leaves|limoenblad;celery salt|selderijzout;crispy fried shallots|gebakken uitjes;red pepper flakes|chilivlokken;crushed red pepper|chilivlokken;granulated garlic|knoflookpoeder;granulated onion|uienpoeder;corn flour|maizena;beef broth|runderbouillon;chicken broth|kippenbouillon;beef stock|runderbouillon;capsicums|paprika's;capsicum|paprika;jalapeño|jalapeñopeper;jalapeño pepper|jalapeñopeper;celery rib|bleekselderij;celery ribs|bleekselderij;chick peas|kikkererwten;rib eye|ribeye;pomegranate seeds|granaatappelpitjes;ginger garlic paste|gember-knoflookpasta
`;

  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const norm = s => (s || '').toLowerCase().normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  const squeeze = s => s.replace(/([aeou])\1/g, '$1').replace(/v$/, 'f').replace(/z$/, 's');
  // Rough word stems, enough to match singular with plural in both languages.
  function stems(s) {
    const out = new Set([s]);
    const add = x => { if (x.length > 2) out.add(squeeze(x)); };
    add(s);
    if (/ies$/.test(s)) add(s.slice(0, -3) + 'y');
    if (/oes$/.test(s)) add(s.slice(0, -2));
    if (/'?s$/.test(s)) add(s.replace(/'?s$/, ''));
    if (/en$/.test(s)) { add(s.slice(0, -2)); const u = s.slice(0, -2); if (/([bdfgklmnprst])\1$/.test(u)) add(u.slice(0, -1)); }
    if (/n$/.test(s)) add(s.slice(0, -1));
    return [...out];
  }
  const LEAD = /^(?:(?:about|approx\.?|circa|ca\.?|fresh|freshly|large|medium|small|big|ripe|organic|good|quality|extra|virgin|chopped|diced|sliced|grated|crushed|minced|peeled|cooked|finely|roughly|heaped|level|the|some|vers|verse|grote?|kleine?|middelgrote?|rijpe?|biologische?|fijngesneden|gesneden|gehakte?|gesnipperde?|geperste?|geraspte?|gekookte?|fijngehakte?|flinke?|volle?|afgestreken|wat|beetje|een beetje|milde?|of|van|de|het) )+/;

  function buildIndex(extra) {
    const ix = { en: new Map(), nl: new Map() };
    const pairs = WORDS.split(';').map(x => x.trim()).filter(Boolean).map(x => x.split('|'));
    const all = [...(extra || []), ...pairs];
    const put = (m, k, v) => { if (!m.has(k)) m.set(k, v); };
    for (const [en, nl] of all) if (en && nl) { put(ix.en, norm(en), cap(nl)); put(ix.nl, norm(nl), cap(en)); }
    for (const [en, nl] of all) if (en && nl) {
      for (const k of stems(norm(en))) put(ix.en, '~' + k, cap(nl));
      for (const k of stems(norm(nl))) put(ix.nl, '~' + k, cap(en));
    }
    return ix;
  }
  let index = buildIndex([]);
  const learn = pairs => { index = buildIndex(pairs); };

  function find(map, name) {
    const full = norm(name).replace(/[.,;:]+$/, '');
    const bare = full.replace(LEAD, '');
    for (const k of new Set([full, bare])) if (map.has(k)) return map.get(k);
    for (const k of new Set([full, bare])) for (const s of stems(k)) if (map.has('~' + s)) return map.get('~' + s);
    return '';
  }
  const toDutch = en => find(index.en, en);
  const toEnglish = nl => find(index.nl, nl);

  // ---------- language ----------
  const NL = /\b(de|het|een|en|van|met|voor|tot|uit|naar|minuten|uur|voeg|toe|snijd|snij|meng|bak|kook|laat|verwarm|oven|graden|eetlepels?|theelepels?|el|tl|teentjes?|snufje|personen|bereiding|bereidingswijze|ingredi[eë]nten|benodigdheden)\b/gi;
  const EN = /\b(the|a|an|and|of|with|for|until|from|into|minutes?|hours?|add|cut|mix|bake|cook|let|heat|preheat|oven|degrees|tablespoons?|teaspoons?|tbsp|tsp|cups?|cloves?|pinch|serves|method|ingredients|directions|instructions|stir)\b/gi;
  const language = text => ((text.match(NL) || []).length > (text.match(EN) || []).length ? 'nl' : 'en');

  // ---------- amounts and units ----------
  const FR = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
  const N1 = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[½¼¾⅓⅔⅛⅜⅝⅞]?|[½¼¾⅓⅔⅛⅜⅝⅞])';
  const AMT = N1 + '(?:\\s?(?:-|–|to|tot|à)\\s?' + N1 + ')?';
  const UNIT = [
    ['kg', 'kg|kilo|kilos|kilogram|kilograms'], ['g', 'g|gr|gram|grams|grammes|gms?'], ['mg', 'mg'],
    ['ml', 'ml|millilitres?|milliliters?|milliliter'], ['cl', 'cl'], ['dl', 'dl|deciliter'], ['l', 'l|liter|liters|litre|litres'],
    ['tbsp', 'tbsps?|tbs|tablespoons?|eetlepels?|el'], ['tsp', 'tsps?|teaspoons?|theelepels?|tl'],
    ['cup', 'cups?|c|kopjes?|kop'], ['pinch', 'pinch|pinches|snufjes?|snuf'], ['can', 'cans?|tins?|blikjes?|blik|blikken'],
    ['jar', 'jars?|potjes?|pot'], ['bunch', 'bunch|bunches|bosjes?|bos'], ['pack', 'packs?|packets?|packages?|pkgs?|pkt|pakjes?|pak|pakken|zakjes?|zak|sachets?'],
    ['sprig', 'sprigs?|takjes?|takken'], ['slice', 'slices?|plakjes?|plakken|sneetjes?|sneden'], ['handful', 'handfuls?|handjes?|handvol'], ['oz', 'oz|ounces?'], ['lb', 'lbs?|pounds?'],
    ['piece', 'pieces?|stuks?|st']
  ];
  const UNITS = UNIT.map(([u, p]) => [u, new RegExp('^(?:' + p + ')$', 'i')]);
  const UALT = UNIT.map(u => u[1]).join('|');
  const START = new RegExp('^(' + AMT + ')\\s*(?:(' + UALT + ')\\b\\.?)?\\s*(.*)$', 'i');
  const BAREUNIT = new RegExp('^(?:a |an |een )?(pinch|snufje|snuf|handful|handje|handvol|bunch|bosje|bos)\\b\\s*(?:of |van )?(.+)$', 'i');
  const END = new RegExp('^(.+?)[\\s:,\\t]+(' + AMT + ')\\s*(' + UALT + ')?\\.?$', 'i');
  const unit = u => { for (const [k, r] of UNITS) if (u && r.test(u)) return k === 'piece' ? '' : k; return ''; };

  function num(s) {
    s = String(s).trim().replace(',', '.');
    let m;
    if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + m[2] / m[3];
    if ((m = s.match(/^(\d+)\/(\d+)$/))) return m[1] / m[2];
    if ((m = s.match(/^(\d+(?:\.\d+)?)?\s?([½¼¾⅓⅔⅛⅜⅝⅞])$/))) return (+m[1] || 0) + FR[m[2]];
    return /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
  }
  function show(n, u) {
    if (/^(g|ml|mg)$/.test(u || '')) return String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
    const w = Math.floor(n + 1e-6), f = n - w;
    if (f < 0.04) return String(w);
    if (!/^(kg|l|dl|cl)$/.test(u || '')) for (const [c, v] of Object.entries(FR)) if (Math.abs(f - v) < 0.03) return (w || '') + c;
    return String(Math.round(n * 100) / 100);
  }
  // "2-3" and "½" scale as well; free text such as "to taste" stays as it is.
  function scale(amount, factor, u) {
    if (!amount) return '';
    const parts = String(amount).split(/\s?(?:-|–|\bto\b|\btot\b|à)\s?/).map(num);
    if (parts.some(isNaN)) return String(amount);
    return parts.map(n => show(n * factor, u)).join('–');
  }

  const numbers = a => { const p = String(a || '').split(/\s?(?:-|–|\bto\b|\btot\b|à)\s?/).map(num); return p.some(isNaN) ? [] : p; };
  const amount = a => { const p = String(a || '').split(/\s?(?:-|–|\bto\b|\btot\b|à)\s?/).map(num); return p.some(isNaN) ? 0 : Math.max(...p); }; // the higher end of a range

  const clean = s => s.replace(/\u00a0/g, ' ').replace(/[▢✔️👉]/gu, ' ').replace(/^[\s•·▪◦●○*□☐☑✓–—-]+(?=\S)/, '').replace(/\s+/g, ' ').trim();

  function ingredient(line, lang) {
    let s = clean(line).replace(/^\*+\s*/, '').replace(/\[(.*?)\]/g, '($1)').replace(/(\d)\s*&\s*(?=\d\/|[½¼¾])/g, '$1 ').replace(/^(?:about|approx\.?|circa|ca\.)\s+(?=\d)/i, ''), amount = '', u = '', pre = '', name = s, m;
    if ((m = s.match(/^(?:an? |een )?(sprinkle|drizzle|dash|splash|knob|little bit|touch|scheutje|klontje|beetje)\s+(?:of |van )?(.+)$/i))) { pre = m[1].toLowerCase(); s = name = m[2]; }
    if ((m = s.match(START)) && m[3]) { amount = m[1].trim(); u = unit(m[2]); name = m[3]; }
    else if ((m = s.match(BAREUNIT))) { u = unit(m[1]); amount = '1'; name = m[2]; }
    else if ((m = s.match(END))) { name = m[1]; amount = m[2].trim(); u = unit(m[3]); }
    name = name.replace(/^(?:of|van)\s+/i, '');
    if ((m = name.match(/^\(([^)]*)\)\s*(?:of\s+)?(\S.*)$/))) { pre = [pre, m[1]].filter(Boolean).join(', '); name = m[2]; } // "2 cups (320 g) flour"
    let note = '';
    if ((m = name.match(/^([^,(]+?)\s*(?:,\s*(.+)|\((.+?)\)\s*(.*))$/))) { note = [m[2] || m[3], m[4]].filter(Boolean).join(' '); name = m[1]; }
    // "Chives finely sliced", "salt to taste": the last words say how, not what
    if ((m = name.match(/^(\S.*?)\s+((?:(?:finely|thinly|roughly|coarsely|lightly|freshly|fijn|grof)\s+)?(?:chopped|sliced|diced|minced|grated|shredded|crushed|halved|quartered|mashed|melted|softened|divided|separated|peeled|beaten|cubed|fijngesneden|fijngehakt|gehakt|geraspt|gesnipperd|gesneden|geperst)|to taste|to top|to glaze|to serve|for serving|for cooking|for topping|naar smaak|optional|optioneel)$/i))) { name = m[1]; note = [m[2].toLowerCase(), note].filter(Boolean).join(', '); }
    note = [pre, note.replace(/[;.]+$/, '').replace(/^([^(]*)\)$/, '$1').replace(/\(([^)]*)$/, '($1)').replace(/\s+,/g, ',').trim()].filter(Boolean).join(', ');
    name = name.replace(/[.;:*]+$/, '').trim();
    // "2 cloves garlic" and "2 teentjes knoflook" keep the counting word.
    if ((m = name.match(/^(?:cloves?)(?: of)? (garlic)$/i))) name = 'garlic cloves';
    let en = '', nl = '';
    const a = toDutch(name), b = toEnglish(name);
    if (lang === 'nl' ? b : !a && b) { nl = cap(name); en = b; }
    else if (a) { en = cap(name); nl = a; }
    else if (lang === 'nl') nl = cap(name); else en = cap(name);
    const P = root.Pantry && (!en || !nl) && root.Pantry.find(name); // fall back on the master list
    if (P) { en = en || P.en; nl = nl || P.nl; }
    return { amount, unit: u, en, nl, note };
  }
  const known = l => { const i = ingredient(l, 'en'); return !!(i.en && i.nl); };

  // ---------- whole recipe ----------
  const H_ING = /^(ingredients?|ingredi[eë]nt(en)?|benodigdheden|boodschappen|you need|you will need|what you need|nodig|dit heb je nodig)\b[^.]{0,30}$/i;
  const H_MET = /^(methods?|preparation|instructions?|directions?|steps?|how to make( it)?|bereiding(swijze)?|werkwijze|instructies|stappen|zo maak je het|aan de slag|voorbereiding)\b[^.]{0,20}$/i;
  const H_NOTE = /^(notes?|tips?|opmerking(en)?|notities?|variaties?|variations?)\b\s*:?$/i;
  const SERV = /(?:serves|servings?|voor|for|personen|porties|yield|makes)\s*:?\s*(\d{1,2})\b|(\d{1,2})\s*(?:personen|persons|people|pers\b|servings|porties|servings)/i;
  const NUMB = /^(?:(?:step|stap)\s*)?\d{1,2}\s*[.):]\s*(?=[^\d\s])/i;

  function minutes(line) {
    if (!/(time|tijd|duur|duration|\btotal|totaal|prep|cook|bereid|oven)/i.test(line) && line.length > 24) return 0;
    let t = 0, m;
    if ((m = line.match(/(\d+(?:[.,]\d+)?|½)\s*(?:h\b|hrs?\b|hours?\b|uur\b|u\b)/i))) t += num(m[1]) * 60;
    if ((m = line.match(/(\d+)\s*(?:min\b|mins\b|minutes?\b|minuten\b|m\b)/i))) t += +m[1];
    return Math.round(t);
  }

  function recipe(text, title) {
    const lines = text.replace(/\r/g, '').split('\n').map(l => l.replace(/\u00a0/g, ' ').trim()).filter(l => /[^\s•·▪◦●○*□☐–—-]/.test(l));
    const lang = language(text);
    const r = { title: (title || '').trim(), servings: null, minutes: null, ingredients: [], steps: [], notes: '', source_url: '', video_url: '', image: -1, lang };
    const notes = [];
    const hasI = lines.some(l => H_ING.test(clean(l)) && clean(l).length < 45);
    const hasM = lines.some(l => H_MET.test(clean(l)) && clean(l).length < 45);
    let mode = 'top';
    lines.forEach((rawLine, n) => {
      const pic = rawLine.match(/^\u0001(\d+)$/); // a picture in this place on a OneNote page
      if (pic) { const last = r.steps[r.steps.length - 1]; if (mode === 'steps' && last && last.image < 0) last.image = +pic[1]; else if (r.image < 0) r.image = +pic[1]; return; }
      const l = clean(rawLine), url = l.match(/https?:\/\/[^\s<>"]+/);
      if (url && /\/\/(www\.|m\.)?(youtu\.be|youtube\.com)\//i.test(url[0])) { r.video_url = r.video_url || url[0]; if (l.length < url[0].length + 30) return; }
      else if (url && !r.source_url) { r.source_url = url[0]; if (l.length < url[0].length + 30) return; }
      if (!r.title && n === 0 && l.length < 80 && !H_ING.test(l)) { r.title = l; return; }
      if (n < 3 && norm(l) === norm(r.title)) return;
      if (l.length < 45) {
        if (H_ING.test(l)) { mode = 'ing'; const s = l.match(SERV); if (s) r.servings = +(s[1] || s[2]); return; }
        if (H_MET.test(l)) { mode = 'steps'; return; }
        if (H_NOTE.test(l)) { mode = 'notes'; return; }
      }
      const numbered = NUMB.test(l), looks = !numbered && l.length < 90 && !/[.!]$/.test(l.replace(/\b(gr|st|el|tl)\.$/i, '')) && (START.test(l) || BAREUNIT.test(l) || END.test(l));
      if (mode !== 'steps' && mode !== 'notes' && l.length < 70) {
        const s = l.match(SERV), t = minutes(l);
        if ((s && !(looks && known(l))) || t) { if (s) r.servings = +(s[1] || s[2]); if (t) r.minutes = Math.max(r.minutes || 0, t); return; }
      }
      if (mode === 'top') {
        if (!hasI && (looks || (l.length < 40 && known(l)))) mode = 'ing';
        else if (numbered && !hasI) mode = 'steps';
        else { notes.push(l); return; }
      } else if (mode === 'ing' && !hasM && (numbered || (!looks && (l.length > 60 || /[.!]$/.test(l))))) mode = 'steps';
      if (mode === 'ing') {
        if (/:$/.test(l) && !looks) r.ingredients.push({ head: l.replace(/:$/, '') });
        else r.ingredients.push(ingredient(l, lang));
      } else if (mode === 'steps') { const s = l.replace(NUMB, ''); if (s) r.steps.push({ text: s, image: -1 }); }
      else notes.push(l);
    });
    // A lone photo, or one after the last step, usually shows the finished dish.
    const withPic = r.steps.filter(x => x.image >= 0), end = r.steps[r.steps.length - 1];
    const dish = r.image < 0 && (withPic.length === 1 ? withPic[0] : end && end.image >= 0 ? end : null);
    if (dish) { r.image = dish.image; dish.image = -1; }
    r.notes = notes.join('\n');
    r.title = r.title || 'Untitled recipe';
    return r;
  }

  // OneNote pages arrive as HTML. DOMParser never runs scripts or loads images.
  function htmlToPage(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const out = [], imgs = [];
    let line = '';
    const flush = () => { if (line.trim()) out.push(line.replace(/\s+/g, ' ').trim()); line = ''; };
    (function walk(node) {
      for (const c of node.childNodes) {
        if (c.nodeType === 3) line += c.nodeValue;
        else if (c.nodeType === 1) {
          const t = c.tagName;
          if (/^(SCRIPT|STYLE|TITLE|HEAD)$/.test(t)) continue;
          if (t === 'IMG') { const s = c.getAttribute('data-fullres-src') || c.getAttribute('src'); if (s) { flush(); out.push('\u0001' + (imgs.push(s) - 1)); } continue; }
          if (t === 'BR') { flush(); continue; }
          if (t === 'TR') { flush(); line = [...c.children].map(x => x.textContent.trim()).filter(Boolean).join(' '); flush(); c.querySelectorAll('img').forEach(i => { const s = i.getAttribute('data-fullres-src') || i.getAttribute('src'); if (s) out.push('\u0001' + (imgs.push(s) - 1)); }); continue; }
          const block = /^(P|DIV|LI|UL|OL|H[1-6]|TABLE|TBODY)$/.test(t);
          if (block) flush();
          if (t === 'LI' && c.parentNode.tagName === 'OL') line = ([...c.parentNode.children].indexOf(c) + 1) + '. ';
          walk(c);
          if (block) flush();
        }
      }
    })(doc.body);
    flush();
    return { title: (doc.title || '').trim(), text: out.join('\n'), images: imgs };
  }

  root.RecipeText = { numbers, recipe, ingredient, scale, amount, toDutch, toEnglish, learn, htmlToPage, language, norm, count: WORDS.split(';').length };
})(typeof window === 'undefined' ? globalThis : window);
