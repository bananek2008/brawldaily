import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const assets = path.join(root, 'assets');
fs.mkdirSync(assets, { recursive: true });

const background = '#070D1C';
const gold = '#FFC83D';
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">',
  '<rect width="512" height="512" rx="112" fill="' + background + '"/>',
  '<path d="M256 64l60 124 136 19-98 94 24 134-122-66-122 66 24-134-98-94 136-19z" fill="' + gold + '"/>',
  '<circle cx="256" cy="256" r="44" fill="' + background + '"/>',
  '<path d="M256 226v60M226 256h60" stroke="' + gold + '" stroke-width="13" stroke-linecap="round"/>',
  '</svg>'
].join('');

const adaptiveSvg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">',
  '<path d="M256 62l60 124 136 19-98 94 24 134-122-66-122 66 24-134-98-94 136-19z" fill="' + gold + '"/>',
  '<circle cx="256" cy="256" r="44" fill="' + background + '"/>',
  '<path d="M256 226v60M226 256h60" stroke="' + gold + '" stroke-width="13" stroke-linecap="round"/>',
  '</svg>'
].join('');

await sharp(Buffer.from(svg)).resize(1024, 1024).png().toFile(path.join(assets, 'icon.png'));
await sharp(Buffer.from(adaptiveSvg)).resize(1024, 1024).png().toFile(path.join(assets, 'adaptive-icon.png'));
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(path.join(assets, 'splash.png'));
console.log('BrawlDaily launcher and splash assets prepared.');
