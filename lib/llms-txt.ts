import { PERSON_AUTHORS } from '@/lib/authors';
import {
  ADVERTISING_POLICY_PATH,
  CORRECTIONS_POLICY_PATH,
  EDITORIAL_POLICY_PATH,
  SITE_FEED_URL,
  SITE_NAME,
  SITE_NEWS_SITEMAP_URL,
  SITE_SITEMAP_URL,
  SITE_URL,
} from '@/lib/json-ld';
import { SITE_OPERATOR } from '@/lib/operator';

type LlmsLink = {
  href: string;
  title: string;
  description: string;
};

const SECTIONS: readonly LlmsLink[] = [
  {
    href: '/',
    title: 'Acasă',
    description: 'Știri crypto, analiză de piață și date on-chain, în limba română.',
  },
  {
    href: '/stiri',
    title: 'Știri',
    description: 'Arhiva știrilor publicate: analize de piață și știri crypto explicate.',
  },
  {
    href: '/market-pulse',
    title: 'Pulsul Bitcoin',
    description: 'Arhiva Pulsul Bitcoin, publicat 7 zile din 7.',
  },
  {
    href: '/market',
    title: 'Piața azi',
    description: 'Preț Bitcoin azi, plus cursuri și date de piață pentru criptomonede.',
  },
  {
    href: '/hub/bitcoin',
    title: 'Hub Bitcoin',
    description: 'Știrile și analizele despre Bitcoin.',
  },
  {
    href: '/hub/mica',
    title: 'Hub MiCA',
    description: 'Articole despre MiCA, compliance, exchange-uri licențiate și reglementarea europeană.',
  },
  {
    href: '/hub/securitate',
    title: 'Hub Securitate',
    description: 'Ghiduri și alerte despre securitatea portofelelor, hack-uri, phishing și bune practici.',
  },
  {
    href: '/hub/stiri-crypto-romania',
    title: 'Știri crypto România',
    description: 'Unde citești știri crypto și Bitcoin în română și cum verifici o informație.',
  },
  {
    href: '/interviuri',
    title: 'Interviuri',
    description: 'Interviuri publicate cu invitați din crypto și tech.',
  },
  {
    href: '/incepe-aici',
    title: 'Începe aici',
    description: 'Pași pentru cine pornește de la zero: Bitcoin, cumpărare, păstrare, țepe, taxe și piață.',
  },
  {
    href: '/academie',
    title: 'Academia Crypto',
    description: 'Ghiduri crypto: Bitcoin, Ethereum, portofele, tokenomics, RSI, cicluri de piață și legislație.',
  },
  {
    href: '/glosar',
    title: 'Glosar',
    description: 'Termeni crypto explicați pe scurt, în română.',
  },
  {
    href: '/taxe',
    title: 'Taxe crypto 2026',
    description: 'Calculator orientativ și ghid despre impozitarea câștigurilor din crypto în România.',
  },
  {
    href: '/portofele',
    title: 'Portofele crypto',
    description: 'Portofele hardware, cu prețuri de pornire și linkuri către magazinele oficiale. Știrile Crypto nu vinde dispozitivele.',
  },
  {
    href: '/airdrop-alert',
    title: 'Airdrop Alert',
    description: 'Programe de airdrop și puncte: stare, fereastră și sursa principală.',
  },
  {
    href: '/lichidari',
    title: 'Harta pieței',
    description: 'Variația pe 24 de ore a principalelor active după capitalizare.',
  },
  {
    href: '/raport-strategic',
    title: 'Ce cumpără balenele',
    description: 'Analiză despre cine controlează fluxurile globale de capital.',
  },
  {
    href: '/analiza-tehnica',
    title: 'Analiză tehnică',
    description: 'Analiză tehnică educațională pentru un activ crypto. Pagină de produs, nu știre.',
  },
  {
    href: '/despre',
    title: 'Despre',
    description: 'Cine publică Știrile Crypto, principiile editoriale și datele operatorului.',
  },
  {
    href: '/redactie',
    title: 'Redacție',
    description: 'Cine publică Știrile Crypto: rolul redacției, principii editoriale și date de contact.',
  },
  {
    href: '/intrebari-frecvente',
    title: 'Întrebări frecvente',
    description: 'Ce este Știrile Crypto, cine semnează analizele și cum alegi o sursă crypto în română.',
  },
  {
    href: EDITORIAL_POLICY_PATH,
    title: 'Politică editorială',
    description: 'Cum verifică Știrile Crypto faptele, ce surse folosește și cum separă știrea de analiză și de conținutul comercial.',
  },
  {
    href: CORRECTIONS_POLICY_PATH,
    title: 'Corecturi',
    description: 'Cum raportezi o eroare și cum publicăm corectura când un fapt din articol este greșit.',
  },
  {
    href: ADVERTISING_POLICY_PATH,
    title: 'Publicitate și afiliere',
    description: 'Cum sunt marcate conținutul plătit și linkurile de afiliere.',
  },
  {
    href: '/media-kit',
    title: 'Kit media',
    description: 'Media kit 2026 pentru Știrile Crypto și Daniel Mihai, în română și în engleză.',
  },
  {
    href: '/contact',
    title: 'Contact',
    description: 'Contact pentru suport, parteneriate sau semnalarea unei știri.',
  },
  {
    href: '/termeni',
    title: 'Termeni și condiții',
    description: 'Termenii de folosire a stirilecrypto.ro. Informație educativă, fără consultanță financiară autorizată.',
  },
  {
    href: '/confidentialitate',
    title: 'Confidențialitate',
    description: 'Cum colectăm, folosim și protejăm datele personale, în conformitate cu GDPR.',
  },
  {
    href: '/cookies',
    title: 'Cookie-uri',
    description: 'Ce cookie-uri folosim și cum poți controla preferințele din browser.',
  },
];

function absoluteUrl(path: string): string {
  return path === '/' ? SITE_URL : `${SITE_URL}${path}`;
}

function markdownLink(item: LlmsLink): string {
  return `- [${item.title}](${absoluteUrl(item.href)}): ${item.description}`;
}

/** Romanian llms.txt for citation crawlers. Copy is taken from published pages. */
export function buildLlmsTxt(): string {
  const authorLines = PERSON_AUTHORS.map(
    (author) => `- [${author.name}](${absoluteUrl(author.path)}): ${author.role}.`,
  );

  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_NAME} (stirilecrypto.ro) este o publicație online din România care publică, în limba română, știri crypto, analize de piață și date on-chain despre Bitcoin, Ethereum, reglementare (MiCA), securitate și taxe.`,
    '',
    `Adresa oficială: ${SITE_URL}`,
    '',
    `${SITE_NAME} explică ce s-a întâmplat în piața crypto și de ce contează. Nu inventăm cifre de audiență.`,
    '',
    '## Secțiuni',
    '',
    ...SECTIONS.map(markdownLink),
    ...authorLines,
    '',
    '## De reținut',
    '',
    `- Articole: ${SITE_URL}/stiri/{slug}`,
    `- Pulsul Bitcoin: ${SITE_URL}/market-pulse/{slug}`,
    `- Interviuri: ${SITE_URL}/interviuri/{slug}`,
    `- Ghiduri Academie: ${SITE_URL}/academie/{slug}`,
    `- Știrile din ultimele 48 de ore: ${SITE_NEWS_SITEMAP_URL}`,
    `- Flux RSS: ${SITE_FEED_URL}`,
    `- Hartă completă: ${SITE_SITEMAP_URL}`,
    `- ${SITE_NAME} este operată de ${SITE_OPERATOR.name}, cu sediul la ${SITE_OPERATOR.address}. ${SITE_OPERATOR.taxIdLabel}: ${SITE_OPERATOR.taxId}. Date operator: ${SITE_URL}/despre#date-operator`,
    `- Redactorul publicației este Daniel Mihai. Email editorial: ${SITE_OPERATOR.email}`,
    `- Linkurile de afiliere sunt marcate. Detalii: ${SITE_URL}${ADVERTISING_POLICY_PATH}`,
    '',
    '## Contact',
    '',
    `- ${SITE_URL}/contact`,
    '',
  ].join('\n');
}
