// Interface language, chosen with the flags.
const STORE_KEY = 'jotahscript.lang';
export const LANGS = { en: 'English', es: 'Spanish', pt: 'Portuguese' };

const FOOTER = {
  en: 'Open, educational, non-profit project. Not affiliated with artists, labels or YouTube. Audio via <a href="https://www.youtube.com" target="_blank" rel="noopener">YouTube</a> · Lyrics via <a href="https://lrclib.net" target="_blank" rel="noopener">LRCLIB</a> · <a href="https://github.com/1mj0t4h/jotahscript" target="_blank" rel="noopener">MIT</a> code · Rights holder? <a href="https://github.com/1mj0t4h/jotahscript/issues" target="_blank" rel="noopener">Ask for removal</a>',
  es: 'Proyecto abierto, educativo y sin fines de lucro. No está afiliado a artistas, sellos ni YouTube. Audio vía <a href="https://www.youtube.com" target="_blank" rel="noopener">YouTube</a> · Letras vía <a href="https://lrclib.net" target="_blank" rel="noopener">LRCLIB</a> · Código <a href="https://github.com/1mj0t4h/jotahscript" target="_blank" rel="noopener">MIT</a> · ¿Eres titular de derechos? <a href="https://github.com/1mj0t4h/jotahscript/issues" target="_blank" rel="noopener">Pide que se retire</a>',
  pt: 'Projeto aberto, educativo e sem fins lucrativos. Não é afiliado a artistas, gravadoras nem ao YouTube. Áudio via <a href="https://www.youtube.com" target="_blank" rel="noopener">YouTube</a> · Letras via <a href="https://lrclib.net" target="_blank" rel="noopener">LRCLIB</a> · Código <a href="https://github.com/1mj0t4h/jotahscript" target="_blank" rel="noopener">MIT</a> · É titular de direitos? <a href="https://github.com/1mj0t4h/jotahscript/issues" target="_blank" rel="noopener">Peça a remoção</a>'
};

const STRINGS = {
  en: {
    'rank.label': 'Ranking', 'rank.title': 'Top players',
    'rank.intro': 'The best jotahscript players. Log in and finish songs to appear here.',
    'rank.tab.streak': 'Longest streak', 'rank.tab.songs': 'Most songs', 'rank.tab.week': 'Weekly top', 'rank.unit.week': 'pts', 'rank.allSongs': 'All songs (best score)', 'rank.song': 'Song', 'rank.resets': 'Resets in {d}d {h}h', 'rank.emptyWeek': 'No scores this week yet. Be the first!',
    'rank.unit.streak': 'days', 'rank.unit.songs': 'songs', 'rank.unit.score': 'pts',
    'rank.loading': 'Loading…', 'rank.empty': 'No one here yet. Be the first!', 'rank.error': 'Could not load the ranking.',
    'rank.note': 'Score (0–1000) = green letters ÷ letters in the song × time index (how long the lyrics last ÷ how long you took, max 1). Weekly scores reset every Monday.',
    'login.label': 'Login', 'login.title': 'Log in to jotahscript',
    'login.intro': 'Save your streak, your songs and your best score, and show up in the ranking.',
    'login.google': 'Continue with Google', 'login.or': 'or with your email', 'login.emailPh': 'you@email.com', 'login.send': 'Send link',
    'login.sent': 'We sent a login link to {email}. Open it on this device to come in.',
    'login.confirm': 'Type your email again to finish logging in.',
    'login.error': 'Could not log in. Try again.', 'login.notReady': 'Login is not available yet.', 'login.logout': 'Log out',
    'profile.streak': 'day streak', 'profile.bestStreak': 'best streak', 'profile.songs': 'songs completed', 'profile.score': 'best score',
    'res.score': 'points', 'res.save.saved': 'Saved to your profile and the ranking.', 'res.save.guest': 'Log in to save your score in the ranking.', 'res.save.error': 'Your score could not be saved.',
    'search.placeholder': 'Search song, artist or language…',
    'add.title': 'Add a song',
    'flags.label': 'Language',
    'help.label': 'Tutorial',
    'help.title': 'How to use jotahscript',
    'theme.title': 'Light / dark mode',
    'noResults': 'No songs found.',
    'pageInfo': '{a}–{b} of {n} songs',
    'page.first': 'First page', 'page.prev': 'Previous page', 'page.next': 'Next page', 'page.last': 'Last page',
    'ctl.voice': 'Audio', 'ctl.voiceTitle': 'Not available yet',
    'ctl.wait': 'Wait', 'ctl.play': 'Play', 'ctl.slower': 'Slower', 'ctl.speed': 'Speed', 'ctl.faster': 'Faster',
    'ctl.restart': 'Restart', 'ctl.home': 'Back',
    'footer': FOOTER.en,
    'dlg.title': 'Add music to jotahscript',
    'dlg.intro': 'Every song becomes language practice: you hear it, read it and type it word by word.',
    'dlg.suggestTitle': 'Want to suggest a song?',
    'dlg.suggestText': 'Propose it on GitHub with the name, the artist and, if you can, the link to the official audio on YouTube.',
    'dlg.suggestNote': 'Copyrighted songs may be removed if the rights holder asks.',
    'dlg.suggestBtn': 'Suggest on GitHub',
    'dlg.artistTitle': 'Are you an artist or singer?',
    'dlg.artistText': 'Get your music to people around the world who are learning a language. Your song could be the one someone listens to, reads and types until they know it by heart.',
    'dlg.li1': 'It appears under your artist name.',
    'dlg.li2': 'Free and non-profit: educational use only.',
    'dlg.li3': 'You can ask us to remove it anytime.',
    'dlg.cta': 'Message us on social media:',
    'dlg.consent': 'By sending us your song, you agree to its use on jotahscript on a non-profit, educational-only basis.',
    'dlg.close': 'Close',
    'res.title': 'Song finished!', 'res.wpm': 'wpm', 'res.acc': 'accuracy', 'res.words': 'words', 'res.again': 'Again', 'res.home': 'Home',
    'copyright': 'Copyrighted song © {artist} and its rights holders. Played from YouTube for educational purposes only.',
    'st.loading': 'Loading lyrics…',
    'st.start': 'Press enter or click the video to start',
    'st.notFound': 'No synced lyrics found for this song.',
    'st.paused': 'Paused · press enter to continue',
    'st.ended': 'The song ended · finish typing the lyrics',
    'st.waitSpace': 'Type a <kbd>space</kbd> to move on to the next word',
    'st.waitFinish': 'Finish <b>"{word}"</b> · <b>{rest}</b> left',
    'st.waitWord': 'Type <b>"{word}"</b> to continue',
    'st.waitWordVoice': 'Say or type <b>"{word}"</b> to continue',
    'st.noSpeech': 'Your browser does not support speech recognition. Try Chrome or Edge.',
    'tour.step': 'Step {i} of {n}', 'tour.skip': 'Skip', 'tour.prev': 'Back', 'tour.next': 'Next', 'tour.done': 'Got it!',
    'tour.demoTitle': 'Sample song', 'tour.demoArtist': 'Artist',
    'tour.1t': 'Pick a song', 'tour.1p': 'Click any song in the list. Use the search box to find it by name, artist or language. The flags change the page language.',
    'tour.2t': 'Type the first word', 'tour.2p': 'Press <b>enter</b> to start and type the lyrics as the song plays. Each correct letter turns green and <b>space</b> moves to the next word.',
    'tour.3t': 'The music waits for you', 'tour.3p': 'If you fall behind, the song stops until you keep typing. Here we tell you which word is missing.',
    'tour.4t': 'Your controls', 'tour.4p': 'Lower or raise the <b>speed</b> (- / +), go back or forward 3s (← / →), pause with <b>enter</b> or restart with <b>ctrl r</b>.',
    'tour.5t': 'Back to home', 'tour.5p': 'With this button, or the <b>esc</b> key, you go back to the song list.',
  },
  es: {
    'rank.label': 'Ranking', 'rank.title': 'Mejores jugadores',
    'rank.intro': 'Los mejores jugadores de jotahscript. Inicia sesión y termina canciones para aparecer aquí.',
    'rank.tab.streak': 'Mayor racha', 'rank.tab.songs': 'Más canciones', 'rank.tab.week': 'Top semanal', 'rank.unit.week': 'pts', 'rank.allSongs': 'Todas las canciones (mejor puntaje)', 'rank.song': 'Canción', 'rank.resets': 'Se reinicia en {d} d {h} h', 'rank.emptyWeek': 'Todavía no hay puntajes esta semana. ¡Sé el primero!',
    'rank.unit.streak': 'días', 'rank.unit.songs': 'canciones', 'rank.unit.score': 'pts',
    'rank.loading': 'Cargando…', 'rank.empty': 'Todavía no hay nadie. ¡Sé el primero!', 'rank.error': 'No se pudo cargar el ranking.',
    'rank.note': 'Puntaje (0–1000) = letras verdes ÷ letras de la canción × índice de tiempo (duración de la letra ÷ lo que tardaste, máx. 1). El top semanal se reinicia cada lunes.',
    'login.label': 'Login', 'login.title': 'Inicia sesión en jotahscript',
    'login.intro': 'Guarda tu racha, tus canciones y tu mejor puntaje, y aparece en el ranking.',
    'login.google': 'Continuar con Google', 'login.or': 'o con tu correo', 'login.emailPh': 'tu@correo.com', 'login.send': 'Enviar link',
    'login.sent': 'Te enviamos un link a {email}. Ábrelo en este dispositivo para entrar.',
    'login.confirm': 'Escribe tu correo otra vez para terminar de entrar.',
    'login.error': 'No se pudo iniciar sesión. Intenta de nuevo.', 'login.notReady': 'El login todavía no está disponible.', 'login.logout': 'Cerrar sesión',
    'profile.streak': 'días de racha', 'profile.bestStreak': 'mejor racha', 'profile.songs': 'canciones completadas', 'profile.score': 'mejor puntaje',
    'res.score': 'puntos', 'res.save.saved': 'Guardado en tu perfil y en el ranking.', 'res.save.guest': 'Inicia sesión para guardar tu puntaje en el ranking.', 'res.save.error': 'No se pudo guardar tu puntaje.',
    'search.placeholder': 'Buscar canción, artista o idioma…',
    'add.title': 'Agregar una canción',
    'flags.label': 'Idioma',
    'help.label': 'Tutorial',
    'help.title': 'Cómo usar jotahscript',
    'theme.title': 'Modo claro / oscuro',
    'noResults': 'No se encontraron canciones.',
    'pageInfo': '{a}–{b} de {n} canciones',
    'page.first': 'Primera página', 'page.prev': 'Página anterior', 'page.next': 'Página siguiente', 'page.last': 'Última página',
    'ctl.voice': 'Audio', 'ctl.voiceTitle': 'No disponible aún',
    'ctl.wait': 'Wait', 'ctl.play': 'Reproducir', 'ctl.slower': 'Lento', 'ctl.speed': 'Velocidad', 'ctl.faster': 'Rápido',
    'ctl.restart': 'Reiniciar', 'ctl.home': 'Volver',
    'footer': FOOTER.es,
    'dlg.title': 'Suma música a jotahscript',
    'dlg.intro': 'Cada canción se convierte en una práctica de idiomas: se escucha, se lee y se escribe palabra por palabra.',
    'dlg.suggestTitle': '¿Quieres sugerir una canción?',
    'dlg.suggestText': 'Proponla en GitHub con el nombre, el artista y, si puedes, el link del audio oficial en YouTube.',
    'dlg.suggestNote': 'Las canciones con derechos de autor pueden retirarse si su titular lo pide.',
    'dlg.suggestBtn': 'Sugerir en GitHub',
    'dlg.artistTitle': '¿Eres artista o cantante?',
    'dlg.artistText': 'Haz que tu música llegue a personas de todo el mundo que están aprendiendo un idioma. Tu canción puede ser la que alguien escuche, lea y escriba hasta aprendérsela.',
    'dlg.li1': 'Aparece con tu nombre de artista.',
    'dlg.li2': 'Es gratis y sin fines de lucro: solo uso educativo.',
    'dlg.li3': 'Puedes pedir que la retiremos cuando quieras.',
    'dlg.cta': 'Escríbenos por redes:',
    'dlg.consent': 'Al enviarnos tu canción, aceptas que se use en jotahscript sin fines de lucro y solo con fines educativos.',
    'dlg.close': 'Cerrar',
    'res.title': '¡Canción terminada!', 'res.wpm': 'ppm', 'res.acc': 'precisión', 'res.words': 'palabras', 'res.again': 'Otra vez', 'res.home': 'Inicio',
    'copyright': 'Canción con derechos de autor © {artist} y sus titulares. Se reproduce desde YouTube solo con fines educativos.',
    'st.loading': 'Cargando letra…',
    'st.start': 'Pulsa enter o haz clic en el video para empezar',
    'st.notFound': 'No se encontró la letra sincronizada de esta canción.',
    'st.paused': 'En pausa · pulsa enter para continuar',
    'st.ended': 'La canción terminó · termina de escribir la letra',
    'st.waitSpace': 'Te falta poner un <kbd>espacio</kbd> para escribir la próxima palabra',
    'st.waitFinish': 'Te falta terminar <b>"{word}"</b> · faltan <b>{rest}</b>',
    'st.waitWord': 'Te falta escribir <b>"{word}"</b>',
    'st.waitWordVoice': 'Te falta decir o escribir <b>"{word}"</b>',
    'st.noSpeech': 'Tu navegador no soporta reconocimiento de voz. Prueba con Chrome o Edge.',
    'tour.step': 'Paso {i} de {n}', 'tour.skip': 'Saltar', 'tour.prev': 'Anterior', 'tour.next': 'Siguiente', 'tour.done': '¡Entendido!',
    'tour.demoTitle': 'Canción de ejemplo', 'tour.demoArtist': 'Artista',
    'tour.1t': 'Elige una canción', 'tour.1p': 'Haz clic en cualquier canción de la lista. Usa el buscador para encontrarla por nombre, artista o idioma. Las banderas cambian el idioma de la página.',
    'tour.2t': 'Escribe la primera palabra', 'tour.2p': 'Pulsa <b>enter</b> para empezar y escribe la letra mientras suena. Cada letra correcta se pone en verde y con <b>espacio</b> pasas a la siguiente palabra.',
    'tour.3t': 'La música te espera', 'tour.3p': 'Si te quedas atrás, la canción se detiene hasta que sigas escribiendo. Aquí te avisamos qué palabra te falta.',
    'tour.4t': 'Tus controles', 'tour.4p': 'Baja o sube la <b>velocidad</b> (- / +), retrocede o adelanta 3s (← / →), pausa con <b>enter</b> o reinicia con <b>ctrl r</b>.',
    'tour.5t': 'Volver al inicio', 'tour.5p': 'Con este botón, o la tecla <b>esc</b>, regresas a la lista de canciones.',
  },
  pt: {
    'rank.label': 'Ranking', 'rank.title': 'Melhores jogadores',
    'rank.intro': 'Os melhores jogadores do jotahscript. Entre e termine músicas para aparecer aqui.',
    'rank.tab.streak': 'Maior sequência', 'rank.tab.songs': 'Mais músicas', 'rank.tab.week': 'Top semanal', 'rank.unit.week': 'pts', 'rank.allSongs': 'Todas as músicas (melhor pontuação)', 'rank.song': 'Música', 'rank.resets': 'Reinicia em {d} d {h} h', 'rank.emptyWeek': 'Ainda não há pontuações nesta semana. Seja o primeiro!',
    'rank.unit.streak': 'dias', 'rank.unit.songs': 'músicas', 'rank.unit.score': 'pts',
    'rank.loading': 'Carregando…', 'rank.empty': 'Ainda não tem ninguém. Seja o primeiro!', 'rank.error': 'Não foi possível carregar o ranking.',
    'rank.note': 'Pontuação (0–1000) = letras verdes ÷ letras da música × índice de tempo (duração da letra ÷ quanto você levou, máx. 1). O top semanal reinicia toda segunda-feira.',
    'login.label': 'Login', 'login.title': 'Entre no jotahscript',
    'login.intro': 'Salve sua sequência, suas músicas e sua melhor pontuação, e apareça no ranking.',
    'login.google': 'Continuar com Google', 'login.or': 'ou com seu e-mail', 'login.emailPh': 'voce@email.com', 'login.send': 'Enviar link',
    'login.sent': 'Enviamos um link para {email}. Abra neste dispositivo para entrar.',
    'login.confirm': 'Digite seu e-mail de novo para terminar de entrar.',
    'login.error': 'Não foi possível entrar. Tente de novo.', 'login.notReady': 'O login ainda não está disponível.', 'login.logout': 'Sair',
    'profile.streak': 'dias seguidos', 'profile.bestStreak': 'melhor sequência', 'profile.songs': 'músicas concluídas', 'profile.score': 'melhor pontuação',
    'res.score': 'pontos', 'res.save.saved': 'Salvo no seu perfil e no ranking.', 'res.save.guest': 'Entre para salvar sua pontuação no ranking.', 'res.save.error': 'Não foi possível salvar sua pontuação.',
    'search.placeholder': 'Buscar música, artista ou idioma…',
    'add.title': 'Adicionar uma música',
    'flags.label': 'Idioma',
    'help.label': 'Tutorial',
    'help.title': 'Como usar o jotahscript',
    'theme.title': 'Modo claro / escuro',
    'noResults': 'Nenhuma música encontrada.',
    'pageInfo': '{a}–{b} de {n} músicas',
    'page.first': 'Primeira página', 'page.prev': 'Página anterior', 'page.next': 'Próxima página', 'page.last': 'Última página',
    'ctl.voice': 'Áudio', 'ctl.voiceTitle': 'Ainda não disponível',
    'ctl.wait': 'Wait', 'ctl.play': 'Reproduzir', 'ctl.slower': 'Lento', 'ctl.speed': 'Velocidade', 'ctl.faster': 'Rápido',
    'ctl.restart': 'Reiniciar', 'ctl.home': 'Voltar',
    'footer': FOOTER.pt,
    'dlg.title': 'Adicione música ao jotahscript',
    'dlg.intro': 'Cada música vira uma prática de idiomas: você ouve, lê e escreve palavra por palavra.',
    'dlg.suggestTitle': 'Quer sugerir uma música?',
    'dlg.suggestText': 'Proponha no GitHub com o nome, o artista e, se puder, o link do áudio oficial no YouTube.',
    'dlg.suggestNote': 'Músicas com direitos autorais podem ser removidas se o titular pedir.',
    'dlg.suggestBtn': 'Sugerir no GitHub',
    'dlg.artistTitle': 'Você é artista ou cantor?',
    'dlg.artistText': 'Leve sua música a pessoas do mundo todo que estão aprendendo um idioma. Sua música pode ser a que alguém ouve, lê e escreve até aprender.',
    'dlg.li1': 'Aparece com seu nome artístico.',
    'dlg.li2': 'É grátis e sem fins lucrativos: só uso educativo.',
    'dlg.li3': 'Você pode pedir a remoção quando quiser.',
    'dlg.cta': 'Fale com a gente nas redes:',
    'dlg.consent': 'Ao nos enviar sua música, você aceita que ela seja usada no jotahscript sem fins lucrativos e apenas para fins educativos.',
    'dlg.close': 'Fechar',
    'res.title': 'Música concluída!', 'res.wpm': 'ppm', 'res.acc': 'precisão', 'res.words': 'palavras', 'res.again': 'De novo', 'res.home': 'Início',
    'copyright': 'Música com direitos autorais © {artist} e seus titulares. Reproduzida do YouTube apenas para fins educativos.',
    'st.loading': 'Carregando letra…',
    'st.start': 'Pressione enter ou clique no vídeo para começar',
    'st.notFound': 'Não foi encontrada a letra sincronizada desta música.',
    'st.paused': 'Pausado · pressione enter para continuar',
    'st.ended': 'A música terminou · termine de escrever a letra',
    'st.waitSpace': 'Falta um <kbd>espaço</kbd> para escrever a próxima palavra',
    'st.waitFinish': 'Falta terminar <b>"{word}"</b> · faltam <b>{rest}</b>',
    'st.waitWord': 'Falta escrever <b>"{word}"</b>',
    'st.waitWordVoice': 'Falta dizer ou escrever <b>"{word}"</b>',
    'st.noSpeech': 'Seu navegador não suporta reconhecimento de voz. Tente o Chrome ou o Edge.',
    'tour.step': 'Passo {i} de {n}', 'tour.skip': 'Pular', 'tour.prev': 'Anterior', 'tour.next': 'Próximo', 'tour.done': 'Entendi!',
    'tour.demoTitle': 'Música de exemplo', 'tour.demoArtist': 'Artista',
    'tour.1t': 'Escolha uma música', 'tour.1p': 'Clique em qualquer música da lista. Use a busca para encontrá-la por nome, artista ou idioma. As bandeiras mudam o idioma da página.',
    'tour.2t': 'Escreva a primeira palavra', 'tour.2p': 'Pressione <b>enter</b> para começar e escreva a letra enquanto toca. Cada letra certa fica verde e com <b>espaço</b> você passa para a próxima palavra.',
    'tour.3t': 'A música espera você', 'tour.3p': 'Se você ficar para trás, a música para até você continuar escrevendo. Aqui avisamos qual palavra está faltando.',
    'tour.4t': 'Seus controles', 'tour.4p': 'Diminua ou aumente a <b>velocidade</b> (- / +), volte ou avance 3s (← / →), pause com <b>enter</b> ou reinicie com <b>ctrl r</b>.',
    'tour.5t': 'Voltar ao início', 'tour.5p': 'Com este botão, ou a tecla <b>esc</b>, você volta para a lista de músicas.',
  }
};

let lang = 'en';
try { const saved = localStorage.getItem(STORE_KEY); if (STRINGS[saved]) lang = saved; } catch {}

export const uiLang = () => lang;
export const filterLanguage = () => LANGS[lang];
export const langFromFilter = (language) => Object.keys(LANGS).find((k) => LANGS[k] === language);

export function t(key, vars = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

export function applyI18n(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.querySelector('kbd')?.textContent;
    el.title = t(el.dataset.i18nTitle) + (key ? ` (${key})` : '');
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    // Format: "attr:key;attr:key"
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  });
}

export function setLang(code) {
  if (!STRINGS[code] || code === lang) return;
  lang = code;
  try { localStorage.setItem(STORE_KEY, code); } catch {}
  applyI18n();
  document.dispatchEvent(new CustomEvent('langchange', { detail: code }));
}
