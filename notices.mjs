const links=Object.freeze({
 privacy:'#privacy',credits:'#credits',
 google:'https://policies.google.com/privacy',googlePolicy:'https://developers.google.com/terms/api-services-user-data-policy',
 googleAccount:'https://myaccount.google.com/connections',
 github:'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
 repo:'https://github.com/BrunoHC-57/hexlog',
 regulator:'https://www.aepd.es/',contact:'mailto:hexlog.web@gmail.com',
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
  privacyIntro:'Qué datos usa HEXLOG, dónde se guardan y cómo quitarlos.',
  creditsIntro:'Un cuaderno logístico independiente hecho para jugadores de Foxhole.',
  draft:'Última actualización: 13 de diciembre de 2026.',
  privacySections:[
   ['Quién está detrás','HEXLOG es un proyecto personal, gratuito y sin ánimo de lucro de bRUCTALION. Contacto para cualquier asunto de privacidad: '+a('contact','hexlog.web@gmail.com')+'.'],
   ['Qué guarda HEXLOG','HEXLOG no tiene servidor propio, ni cuentas, ni contraseñas, ni anuncios, ni analítica de visitantes, ni cookies de seguimiento. Tus proyectos, depósitos, diario, calculadora, chinchetas y preferencias (idioma, capas del mapa…) se guardan solo en este navegador. Yo no los recibo ni puedo verlos.'],
   ['Si conectas Google Drive','Iniciar sesión con Google es opcional. Los datos viajan directamente entre tu navegador y Google, sin pasar por mí. HEXLOG solo usa su carpeta privada de datos de aplicación en tu Drive: no puede leer tus documentos ni otras carpetas. Sincroniza proyectos, depósitos y su contenido, diario y producción pendiente vinculada a proyectos. No sube los códigos privados de depósitos, el borrador de la calculadora, las chinchetas ni los ajustes del mapa. No escribas datos personales ni códigos en campos que se sincronizan.'],
   ['Datos de tu cuenta de Google','Durante la sesión, HEXLOG lee tu correo y, si existe, tu nombre y foto solo para mostrarlos en el menú, y deriva un identificador para separar las libretas de cada cuenta en el navegador. No se escriben en el Drive ni se envían a ningún sitio. El permiso de acceso es temporal y se conserva únicamente en la pestaña para poder recargar; se borra al cerrar sesión. El uso de datos de Google por HEXLOG cumple la '+a('googlePolicy','política de datos de usuario de las API de Google')+', incluidos los requisitos de uso limitado.'],
   ['Errores y sugerencias','El formulario de comentarios no envía nada por sí mismo: prepara el texto y se abre en tu aplicación de correo o en GitHub, y lo envías tú. Si usas el correo, recibiré el mensaje y la dirección desde la que lo envías; lo uso solo para entender el problema o la idea y responderte si hace falta, y lo conservo mientras sea útil para eso. Si lo publicas en GitHub, será público y estará sujeto a su '+a('github','política de privacidad')+'. No incluyas contraseñas, códigos de depósitos ni datos de otras personas.'],
   ['Servicios externos','La web se aloja en GitHub Pages, que puede registrar datos técnicos de conexión (como la IP) según su '+a('github','política')+'. Google interviene si inicias sesión o guardas en Drive ('+a('google','política de Google')+'). El mapa y el estado de la guerra se piden a la War API de Foxhole: ese servicio ve tu IP y la región consultada, pero no recibe tu libreta ni tus chinchetas. Los enlaces a Foxhole, la wiki o GitHub abren sitios de terceros con sus propias políticas.'],
   ['Cómo consultar, exportar o quitar tus datos','En Ajustes puedes exportar tus datos. Para borrar lo guardado en el navegador, elimina los datos del sitio en su configuración (exporta antes lo que quieras conservar). Para quitar la copia de Drive, usa «Cuenta de Google → Borrar copia de Drive…» después de descargar un respaldo; cerrar sesión no la borra. Para retirar el acceso de HEXLOG a tu cuenta, usa '+a('googleAccount','las conexiones de tu cuenta de Google')+'. Para pedir acceso, corrección o borrado de un mensaje que me hayas enviado, escribe a '+a('contact','hexlog.web@gmail.com')+'. En España puedes reclamar ante la '+a('regulator','AEPD')+'.'],
  ],
  creditSections:[
   ['Foxhole y Siege Camp','HEXLOG es un proyecto de fans, no oficial, sin afiliación ni respaldo de Siege Camp. '+a('foxhole','Foxhole')+' y sus nombres, diseños y signos distintivos pertenecen a sus titulares. Las recetas y nombres se contrastan con el juego, la documentación y la '+a('wiki','Foxhole Wiki comunitaria')+'. El enlace a la wiki no implica que sus imágenes tengan permiso de reutilización.'],
   ['Terreno, símbolos y datos del mapa','Terreno e iconos cartográficos © Siege Camp / Clapfoot, publicados en el repositorio War API bajo '+a('license','CC BY-NC 4.0')+'. Fuentes: '+a('terrain','imágenes regionales')+', '+a('icons','iconos de mapa')+' y '+a('repositoryLicense','licencia del repositorio')+'. En HEXLOG, el terreno se convirtió a WebP y se compuso la vista global; los iconos se convirtieron a PNG y algunos se colorearon o adaptaron. Los puntos y la guerra activa se consultan en la '+a('war','War API')+'. Los centros regionales de la vista global toman como referencia la '+a('centers','tabla publicada en fh_map_exporter de Tsekho')+'. Por esta licencia, HEXLOG es gratuito y no incluye anuncios ni monetización.'],
   ['Ilustraciones de HEXLOG','Los retratos de barcos, tanques, aviones, trenes y estructuras son dibujos vectoriales originales creados para HEXLOG: representan el tipo de vehículo de forma esquemática y no son renders oficiales, capturas ni obras de Siege Camp. La licencia del paquete War API no se extiende a ilustraciones, emblemas ni archivos de otras fuentes. El código está en '+a('repo','GitHub')+'.'],
  ]
 },
 en:{
  privacy:'Privacy',credits:'Credits',section:'About HEXLOG',
  privacyIntro:'What data HEXLOG uses, where it is stored and how to remove it.',
  creditsIntro:'An independent logistics notebook made for Foxhole players.',
  draft:'Last updated: 13 December 2026.',
  privacySections:[
   ['Who is behind it','HEXLOG is a free, non-profit personal project by bRUCTALION. For any privacy matter, contact '+a('contact','hexlog.web@gmail.com')+'.'],
   ['What HEXLOG stores','HEXLOG has no server of its own, no accounts, no passwords, no ads, no visitor analytics and no tracking cookies. Your projects, depots, diary, calculator, map pins and preferences (language, map layers…) are stored only in this browser. I do not receive them and cannot see them.'],
   ['Connecting Google Drive','Google sign-in is optional. Data travels directly between your browser and Google, never through me. HEXLOG only uses its private application data folder in your Drive: it cannot read your documents or other folders. It syncs projects, depots and their contents, the war diary and queued production linked to projects. It does not upload stockpile access codes, the calculator draft, map pins or map settings. Do not enter personal information or access codes in fields that sync.'],
   ['Your Google account data','During a session HEXLOG reads your email and, if available, your name and photo only to show them in the menu, and derives an identifier to keep each account’s notebook separate in the browser. They are not written to Drive or sent anywhere. The access grant is temporary and kept only in the tab so you can reload; it is removed when you sign out. HEXLOG’s use of Google data follows the '+a('googlePolicy','Google API Services User Data Policy')+', including the Limited Use requirements.'],
   ['Bug reports and suggestions','The feedback form sends nothing by itself: it prepares the text and opens your email app or GitHub, and you send it yourself. If you use email, I receive the message and the address you send it from; I use it only to understand the problem or idea and to reply if needed, and keep it while it is useful for that. If you post it on GitHub it is public and subject to its '+a('github','privacy policy')+'. Do not include passwords, stockpile codes or other people’s information.'],
   ['External services','The site is hosted on GitHub Pages, which may log technical connection data (such as your IP) under its '+a('github','policy')+'. Google is involved if you sign in or save to Drive ('+a('google','Google policy')+'). Map and war status are requested from the Foxhole War API: that service sees your IP and the region requested, but does not receive your notebook or pins. Links to Foxhole, the wiki or GitHub open third-party sites with their own policies.'],
   ['Accessing, exporting or removing your data','In Settings you can export your data. To delete what is stored in the browser, clear the site’s data in its settings (export first anything you want to keep). To remove the Drive copy, use “Google account → Delete Drive backup…” after downloading a backup; signing out does not delete it. To revoke HEXLOG’s access to your account, use '+a('googleAccount','your Google Account connections')+'. To ask for access, correction or deletion of a message you sent me, email '+a('contact','hexlog.web@gmail.com')+'. In Spain you can complain to the '+a('regulator','AEPD')+'.'],
  ],
  creditSections:[
   ['Foxhole and Siege Camp','HEXLOG is an unofficial fan project and is not affiliated with or endorsed by Siege Camp. '+a('foxhole','Foxhole')+' and its names, designs and distinctive marks belong to their respective owners. Recipe and item data are checked against the game, documentation and the '+a('wiki','community Foxhole Wiki')+'. Linking to the wiki does not grant permission to reuse its images.'],
   ['Map terrain, symbols and data','Terrain and map icons © Siege Camp / Clapfoot, published in the War API repository under '+a('license','CC BY-NC 4.0')+'. Sources: '+a('terrain','regional images')+', '+a('icons','map icons')+' and the '+a('repositoryLicense','repository licence')+'. HEXLOG converted the terrain to WebP and composed a global overview. Map icons were converted to PNG and some were tinted or adapted. Live public markers and the current war are retrieved from the '+a('war','War API')+'. The overview references the '+a('centers','regional centres published by Tsekho in fh_map_exporter')+'. Because of this licence, HEXLOG is free and carries no ads or monetisation.'],
   ['HEXLOG illustrations','Ship, tank, aircraft, train and structure portraits are original vector drawings made for HEXLOG: they depict the vehicle type schematically and are not official renders, screenshots or Siege Camp artwork. The War API asset licence does not cover illustrations, emblems or files from other sources. The code is on '+a('repo','GitHub')+'.'],
  ]
 },
};
export const noticeLinkText=(lang,kind)=>(bilingual[lang]??bilingual.es)[kind];
export function renderNotice(kind,lang){
 const m=bilingual[lang]??bilingual.es;
 const privacy=kind==='privacy';
 const sections=privacy?m.privacySections:m.creditSections;
 return '<article class="hx-notice"><header class="page-head"><div class="kicker">'+m.section+'</div><h1>'+m[kind]+'</h1><p class="muted">'+(privacy?m.privacyIntro:m.creditsIntro)+'</p></header>'+
  (privacy?'<p class="muted">'+m.draft+'</p>':'')+sections.map(([title,text])=>'<section class="panel"><h2>'+title+'</h2><p>'+text+'</p></section>').join('')+
  '<p><a href="'+links[privacy?'credits':'privacy']+'">'+m[privacy?'credits':'privacy']+'</a></p></article>';
}
