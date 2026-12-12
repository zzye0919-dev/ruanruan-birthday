(() => {
  const poses = {
    guide: { tilt: -5, face: '<path d="M49 68q11 10 22 0M43 58h2m30 0h2"/>', prop: '<path d="M92 81l11-31m-8 6 13 5"/><circle cx="103" cy="48" r="5" fill="#a8f2ff"/>' },
    cheer: { tilt: 6, face: '<path d="M45 57q4-6 8 0m14 0q4-6 8 0"/><path d="M49 65h22q-11 19-22 0Z" fill="#ffb496"/>', prop: '<path d="m21 39-8-10m7 24-12-2m90-12 8-10m-7 24 12-2"/>' },
    star: { tilt: 0, face: '<path d="M52 69q8 7 16 0"/><path d="m46 50 2 5 5 2-5 2-2 5-2-5-5-2 5-2zm28 0 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe9a6"/>', prop: '<path d="m91 21 5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1Z" fill="#ffe296"/>' },
    wave: { tilt: -9, face: '<path d="M42 58q4-6 8 0m24 0h2M51 68q9 8 18 0"/>', prop: '<path d="M88 90q11-6 12-24m6 7q4-5 3-13m-14 5q1-7 6-9"/>' },
  };
  const art = {
    astronaut: {
      halo: '#7edbff',
      body: '<path fill="#878abf" d="M38 91l-8 17h21l8-13m5 0 6 13h21l-9-17"/><path fill="#e6e7fb" d="M38 73h44l6 18-16 10H48L32 91Z"/><path fill="#8de0ee" d="M52 85h16v9H52z"/><rect x="23" y="47" width="74" height="22" rx="9" fill="#aaa8db"/><rect x="29" y="25" width="62" height="58" rx="25" fill="#efeeff"/><rect x="36" y="35" width="48" height="40" rx="19" fill="#344168"/><path d="M43 48q8-10 23-8" stroke="#8cd0ee"/>',
    },
    fox: {
      halo: '#ffbd88',
      body: '<path d="M63 97q27 21 44-4 5-9-1-19-9 16-25 12Z" fill="#e98a6a"/><path d="M95 84q7-5 11-10 6 10 1 19l-5 6Z" fill="#ffe0b3"/><path d="M39 96q-3-17 21-20 25 3 22 20l-9 9H48Z" fill="#c37380"/><path d="M30 55 27 27l25 15h16l25-15-3 28q3 30-30 33-33-3-30-33Z" fill="#f3a06e"/><path d="m33 35 13 10-11 5zm54 0-13 10 11 5z" fill="#9b506c"/><path d="M33 65q11-5 27 8 16-13 27-8-6 17-27 21-21-4-27-21Z" fill="#ffddbd"/>',
    },
    'origami-cat': {
      halo: '#c1b4ff',
      body: '<path d="m70 98 26-20 12 7-21 20Z" fill="#9389c2"/><path d="m36 104 12-26 22-3 17 22-18 10Z" fill="#aaa3db"/><path d="m36 104 25-18 8 21Z" fill="#756998"/><path d="m31 65 1-37 20 13h16l20-13 1 37-12 16H43Z" fill="#d9ceff"/><path d="m31 65 21-24 8 43-17-3Zm58 0L68 41l-8 43 17-3Z" fill="#b3a4df"/><path d="m52 41 8 43 8-43Z" fill="#f0dfff"/>',
    },
  };

  function safeSprite(value) {
    if (typeof value !== 'string' || !value.startsWith('./') || /[\\\x00-\x20]/.test(value)) return null;
    try {
      const url = new URL(value, document.baseURI);
      const directory = new URL('./', document.baseURI);
      const path = decodeURIComponent(url.pathname);
      return url.origin === directory.origin && path.startsWith(decodeURIComponent(directory.pathname)) &&
        !/[\\%]/.test(path) && !path.split('/').some(segment => segment === '..' || segment === '.') ? value : null;
    } catch { return null; }
  }

  function getGuideDataUri(config = {}, pose = 'guide') {
    const expression = Object.hasOwn(poses, pose) ? poses[pose] : poses.guide;
    const type = config?.type;
    if (type === 'none') return null;
    if (type === 'custom') {
      return safeSprite(Object.hasOwn(poses, pose) ? config.customSprites?.[pose] : null) ||
        safeSprite(config.customSprites?.guide);
    }
    const { halo, body } = Object.hasOwn(art, type) ? art[type] : art.astronaut;
    const faceColor = type === 'fox' || type === 'origami-cat' ? '#30213e' : '#e4faff';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><radialGradient id="a"><stop stop-color="${halo}" stop-opacity=".62"/><stop offset="1" stop-color="${halo}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="60" cy="66" r="54" fill="url(#a)"/>
      <circle cx="60" cy="63" r="46" fill="none" stroke="${halo}" stroke-opacity=".36" stroke-dasharray="2 6"/>
      <path d="M14 67v8m-4-4h8m87 22v8m-4-4h8M56 12v8m-4-4h8" stroke="${halo}" stroke-linecap="round"/>
      <g transform="rotate(${expression.tilt} 60 65)" stroke="#362840" stroke-width="2" stroke-linejoin="round">${body}
      <g fill="none" stroke="${faceColor}" stroke-width="3" stroke-linecap="round">${expression.face}</g></g>
      <g fill="none" stroke="${halo}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">${expression.prop}</g>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function renderGuide(config, pose, className = '') {
    const src = getGuideDataUri(config, pose);
    if (!src) return null;
    const image = document.createElement('img');
    image.src = src;
    image.alt = '';
    image.className = className;
    image.draggable = false;
    return image;
  }

  window.MomentGuides = { renderGuide, getGuideDataUri };
})();
