// The Terms and the Privacy Policy, saved with the app so they can be read with no internet.
// Change V to the new date when a change needs a new yes.
export const V = '2026-12-28';
const DATE = 'December 29, 2026', WHO = 'Jaywhynot Inc.', MAIL = 'jaywhyk@gmail.com', REACH = `<a href="mailto:${MAIL}">${MAIL}</a>`;
export const LEGAL = {
  privacy: { name: 'Privacy Policy', parts: [
    ['In short', ['What you save in this map stays on your phone. We do not receive it, and we never sell it.', 'There is no account.']],
    ['What is saved on your phone', ['Your places, contacts, notes, trail pins, photos and settings, and the city maps you download.', 'They are in this app\'s storage in your browser. They are protected by your phone\'s own lock, so keep a passcode on it. Anyone who can open your phone can open this map.']],
    ['Location, motion and camera', ['Your phone asks before the map can use them. They are used only on your phone, to show where you are, count your steps and take a photo at a pin.', 'You can turn them off in your phone\'s settings. Some parts will then not work.']],
    ['What leaves your phone', ['When you open or update the app, or download a city, your phone gets the files from GitHub, which hosts them. Like any website host, GitHub sees your IP address and browser type.', 'If you tap Call or Text, your phone app or messages app opens with that number.', 'If you save a copy or a map to Files, you choose where that file goes.', 'The Revival Cape button opens our website. If you sign a letter of intent there, your name, email and signature are sent to us through Cloudflare and Telegram. We use them to manage your letter and to write to you about the cape.', 'If you choose to support the map, you pay on a page run by Stripe. Stripe handles your card. We see the amount, the date and the details you give there, such as your email, but never your full card number.']],
    ['Deleting it', ['Delete a place, contact or trail in the app at any time. To delete everything, remove the app from your home screen, or clear this website\'s data in your browser settings. We cannot bring it back.']],
    ['Questions', [`${WHO}, Toronto, Canada. Reach us through ${REACH}.`]]] },
  terms: { name: 'Terms of Service', parts: [
    ['In short', ['This map is free. It helps you prepare and find your way, but it is not an emergency service. In danger, call 911 if a phone works.']],
    ['What the map cannot promise', ['The maps, routes, hospitals and other places were saved on a date, and are not live. A road may be closed, a place may have moved, and not every place is listed.', 'Your location can be wrong, more so near tall buildings, indoors and underground. With no GPS, the app only estimates from your steps and compass.', 'The advice in Help is shortened from official sources. Local officials may tell you something different. Follow them.']],
    ['Using it safely', ['Look at the real street before you follow a route. Do not use the map while driving.', 'Download your city and test the app before you need it. Your phone may delete saved files if it runs very low on space. Keep another way to find your way, like a paper map.']],
    ['Our responsibility', ['The map is provided as it is. As far as the law allows, we are not responsible for loss or harm from using it or from it not working. Nothing here takes away rights that the law gives you.']],
    ['Supporting the map', ['The map stays free if you give nothing. A gift is a thank-you tip in Canadian dollars. It is not a charity donation, so there is no tax receipt. If you made a mistake, write to us and we will help.']],
    ['Map data', ['© OpenStreetMap contributors, under the Open Database License. The other sources are named where they are shown.']],
    ['Changes and law', [`If these terms change in an important way, the app will ask you again. The laws of Ontario, Canada apply. ${WHO}, reached through ${REACH}.`]]] }
};
export const read = k => LEGAL[k].parts.map(([h, p]) => `<h3>${h}</h3>` + p.map(t => `<p class="body">${t}</p>`).join('')).join('') + `<p class="soft">Effective ${DATE}</p>`;
