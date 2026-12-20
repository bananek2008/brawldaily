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
  '<path d="M256 82l54 112 123 17-90 85 22 122-109-59-109 59 22-122-90-85 123-17z" fill="' + gold + '"/>',
  '</svg>'
].join('');

const adaptiveSvg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">',
  '<path d="M256 82l54 112 123 17-90 85 22 122-109-59-109 59 22-122-90-85 123-17z" fill="' + gold + '"/>',
  '</svg>'
].join('');

await sharp(Buffer.from(svg)).resize(1024, 1024).png().toFile(path.join(assets, 'icon.png'));
await sharp(Buffer.from(adaptiveSvg)).resize(1024, 1024).png().toFile(path.join(assets, 'adaptive-icon.png'));
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(path.join(assets, 'splash.png'));
console.log('BrawlDaily launcher and splash assets prepared.');
