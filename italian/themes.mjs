// Suggestions use whole words; explicit user choices always take precedence.
export const THEMES=['Everyday life','History','Politics & society','Food & drink','Travel & places','Work & study','Family & relationships','Health & body','Nature & weather','Culture & leisure','Language & communication','General vocabulary'];
const groups={
 'Everyday life':'home house room door window bathroom bedroom clothes shirt trousers shoes wash clean buy shopping daily routine morning evening night today tomorrow yesterday casa stanza porta finestra bagno camera vestiti camicia pantaloni scarpe lavare pulire comprare spesa mattina sera notte oggi domani ieri',
 'History':'history historical ancient medieval century empire emperor kingdom king queen dynasty revolution archaeology battle war army soldier conquest republic feudal roman roman empire storia storico antichità medioevo impero imperatore regno battaglia guerra esercito conquista rinascimento risorgimento fascismo',
 'Politics & society':'politics political government parliament election vote law justice citizen citizenship rights democracy economy tax money bank price cost wages politica governo parlamento elezione voto legge giustizia cittadino democrazia economia tassa denaro banca prezzo',
 'Food & drink':'food eat drink cook cooking bread pasta rice meat fish vegetable fruit cheese milk coffee tea wine beer restaurant kitchen breakfast lunch dinner bakery hunger thirst cibo mangiare bere cucinare pane riso carne pesce verdura frutta formaggio latte caffè vino birra ristorante cucina colazione pranzo cena',
 'Travel & places':'travel journey trip train bus airport plane ticket station hotel passport street road city town country beach mountain sea ship boat viaggio viaggiare treno autobus aeroporto aereo biglietto stazione albergo passaporto strada città paese spiaggia montagna mare nave barca',
 'Work & study':'work job office company business colleague study school university student teacher lesson exam learn book read write lavoro lavorare ufficio azienda collega studiare scuola università studente insegnante lezione esame imparare libro leggere scrivere',
 'Family & relationships':'family mother father parent sister brother son daughter child husband wife friend marriage wedding love famiglia madre padre genitore sorella fratello figlio figlia bambino marito moglie amico matrimonio amore',
 'Health & body':'health body doctor hospital pharmacy medicine illness sick pain head hand eye leg arm foot heart sleep salute corpo medico ospedale farmacia medicina malattia dolore testa mano occhio gamba braccio piede cuore dormire',
 'Nature & weather':'nature weather rain snow wind sun cloud tree flower forest animal dog cat temperature season spring summer autumn winter natura tempo pioggia neve vento sole nuvola albero fiore bosco animale cane gatto temperatura stagione primavera estate autunno inverno',
 'Culture & leisure':'art music film cinema theatre museum painting sport game play holiday leisure dance sing arte musica cinema teatro museo dipinto sport gioco giocare vacanza ballare cantare',
 'Language & communication':'language word sentence speak say ask answer explain understand communication lingua parola frase parlare dire chiedere rispondere spiegare capire comunicazione'
};
const tokens=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('it').match(/[\p{L}]+/gu)||[];
const lexicons=Object.entries(groups).map(([theme,words])=>[theme,new Set(tokens(words))]);
export function cardTheme(card,overrides={}){
 const explicit=overrides?.[card.id]||card.theme;if(THEMES.includes(explicit))return explicit;
 const words=new Set(tokens(`${card.it} ${card.en||''} ${card.fr||''}`));
 let best='General vocabulary',score=0;
 for(const [theme,lexicon] of lexicons){const n=[...words].filter(w=>lexicon.has(w)).length;if(n>score){best=theme;score=n;}}
 // Collection provenance helps historical terms absent from the starter lexicon,
 // but never overrides a specific lexical category such as food or travel.
 if(!score&&/\b(history|historical|storia|storico|storica|rome|romana|romano|medieval|medioevo)\b/i.test(card.collection||''))return 'History';
 return best;
}
