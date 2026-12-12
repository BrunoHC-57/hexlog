const links=Object.freeze({
 privacy:'#privacy',credits:'#credits',
 githubPrivacy:'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',githubHosting:'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages',
 foxhole:'https://www.foxholegame.com/',wiki:'https://foxhole.wiki.gg/',war:'https://clapfoot.github.io/warapi/',
 terrain:'https://github.com/clapfoot/warapi/tree/f13e3bf28c105842e4890363b1196cd1e5569c2f/Images/Maps',
 icons:'https://github.com/clapfoot/warapi/tree/f13e3bf28c105842e4890363b1196cd1e5569c2f/Images/MapIcons',
 repositoryLicense:'https://github.com/clapfoot/warapi/blob/f13e3bf28c105842e4890363b1196cd1e5569c2f/LICENSE.md',
 license:'https://creativecommons.org/licenses/by-nc/4.0/',
 centers:'https://github.com/Tsekho/fh_map_exporter/blob/daf26c89d6c281e0f8d5e0fa37e049706392dbc3/utils/region_centers.json'
});
const a=(key,title)=>'<a href="'+links[key]+'"'+(!/^(?:#|mailto:)/.test(links[key])?' target="_blank" rel="noopener noreferrer"':'')+'>'+title+'</a>';
const bilingual={
 es:{
  privacy:'Privacidad',credits:'Créditos',section:'Información de HEXLOG',
  privacyIntro:"Qué queda en tu navegador y qué necesita conexión.",
  creditsIntro:'Un cuaderno logístico independiente hecho para jugadores de Foxhole.',
  privacySections:[
   ['Guardado en tu dispositivo','Los proyectos, chinchetas, facción, idioma y preferencias del mapa se guardan en este navegador. La calculadora se mantiene mientras la página está abierta. No hay cuentas, sincronización, formularios, anuncios ni analítica propia.'],
   ['Conexiones externas','Los datos públicos de la guerra se consultan en la ' + a('war','War API de Foxhole') + '. No enviamos proyectos ni chinchetas con esas consultas. En la edición alojada en GitHub Pages, GitHub registra la IP de los visitantes por seguridad. Consulta su ' + a('githubPrivacy','aviso de privacidad') + '.'],
   ['Copiar o borrar','Exporta una copia en Ajustes antes de cambiar de navegador o borrar los datos del sitio. Puedes eliminar los proyectos desde HEXLOG o limpiar todos los datos del sitio desde el navegador.']
  ],
  creditSections:[
   ['Foxhole y Siege Camp','HEXLOG es un proyecto de fans, no oficial, sin afiliación ni respaldo de Siege Camp. '+a('foxhole','Foxhole')+' y sus nombres, diseños y signos distintivos pertenecen a sus titulares. Las recetas y nombres se contrastan con el juego, la documentación y la '+a('wiki','Foxhole Wiki comunitaria')+'. El enlace a la wiki no implica que sus imágenes tengan permiso de reutilización.'],
   ['Terreno, símbolos y datos del mapa','Terreno e iconos cartográficos © Siege Camp / Clapfoot, publicados en el repositorio War API bajo '+a('license','CC BY-NC 4.0')+'. Fuentes: '+a('terrain','imágenes regionales')+', '+a('icons','iconos de mapa')+' y '+a('repositoryLicense','licencia del repositorio')+'. En HEXLOG, el terreno se convirtió a WebP y se compuso la vista global; los iconos se convirtieron a PNG y algunos se colorearon o adaptaron. Los puntos y la guerra activa se consultan en la '+a('war','War API')+'. Los centros regionales de la vista global toman como referencia la '+a('centers','tabla publicada en fh_map_exporter de Tsekho')+'.'],
   ['Ilustraciones de HEXLOG','Los retratos de barcos, tanques, aviones, trenes y estructuras son interpretaciones creadas para HEXLOG a partir de referencias visuales del juego. No son renders oficiales ni se presentan como obras de Siege Camp. La licencia del paquete War API no se extiende automáticamente a ilustraciones, emblemas o archivos de otras fuentes.'],
  ]
 },
 en:{
  privacy:'Privacy',credits:'Credits',section:'About HEXLOG',
  privacyIntro:"What stays in your browser and what needs an internet connection.",
  creditsIntro:'An independent logistics notebook made for Foxhole players.',
  privacySections:[
   ['Saved on this device','Projects, pins, faction, language and map preferences stay in this browser. Calculator drafts last while the page is open. There are no accounts, sync, feedback forms, ads or HEXLOG visitor analytics.'],
   ['External connections','Public game data is retrieved from the ' + a('war','Foxhole War API') + '. Your projects and pins are not sent with those requests. When hosted on GitHub Pages, GitHub logs visitor IP addresses for security. See its ' + a('githubPrivacy','privacy statement') + '.'],
   ['Backup or removal','Export a backup from Settings before switching browsers or clearing site data. Delete individual projects in HEXLOG or clear all site data in your browser.']
  ],
  creditSections:[
   ['Foxhole and Siege Camp','HEXLOG is an unofficial fan project and is not affiliated with or endorsed by Siege Camp. '+a('foxhole','Foxhole')+' and its names, designs and distinctive marks belong to their respective owners. Recipe and item data are checked against the game, documentation and the '+a('wiki','community Foxhole Wiki')+'. Linking to the wiki does not grant permission to reuse its images.'],
   ['Map terrain, symbols and data','Terrain and map icons © Siege Camp / Clapfoot, published in the War API repository under '+a('license','CC BY-NC 4.0')+'. Sources: '+a('terrain','regional images')+', '+a('icons','map icons')+' and the '+a('repositoryLicense','repository licence')+'. HEXLOG converted the terrain to WebP and composed a global overview. Map icons were converted to PNG and some were tinted or adapted. Live public markers and the current war are retrieved from the '+a('war','War API')+'. The overview references the '+a('centers','regional centres published by Tsekho in fh_map_exporter')+'.'],
   ['HEXLOG illustrations','Ship, tank, aircraft, train and structure portraits are interpretations made for HEXLOG using in-game visual references. They are not official renders or presented as Siege Camp’s artwork. The War API asset licence does not automatically cover illustrations, emblems or files from other sources.'],
  ]
 },
};
export const noticeLinkText=(lang,kind)=>(bilingual[lang]??bilingual.es)[kind];
export function renderNotice(kind,lang){
 const m=bilingual[lang]??bilingual.es;
 const privacy=kind==='privacy';
 const sections=privacy?m.privacySections:m.creditSections;
 return '<article class="hx-notice"><header class="page-head"><div class="kicker">'+m.section+'</div><h1>'+m[kind]+'</h1><p class="muted">'+(privacy?m.privacyIntro:m.creditsIntro)+'</p></header>'+
  sections.map(([title,text])=>'<section class="panel"><h2>'+title+'</h2><p>'+text+'</p></section>').join('')+
  '<p><a href="'+links[privacy?'credits':'privacy']+'">'+m[privacy?'credits':'privacy']+'</a></p></article>';
}
