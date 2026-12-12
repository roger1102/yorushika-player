import type { CollectionApi } from '../../shared/collection.js';
import { normalize, type Release } from './catalog-data.js';
import {canonicalArtist} from '../online/track-editions.js';
import {verifiedReleaseCovers} from './verified-release-covers.js';
import {officialGallery} from '../gallery/official-gallery.js';
const cache = new Map<string, Promise<string>>();
let running = 0;
const waiting: Array<() => void> = [];
const baseTitle = (value: string) => value.replace(/\s*[（(\[]?(?:feat\.?|ft\.?)\s+[^)）\]]+[)）\]]?$/i, '').trim();
const artistKey = canonicalArtist;
export function releaseCover(api: CollectionApi, release: Release): Promise<string> {
  const existing = cache.get(release.id);
  if (existing) return existing;
  const task = (async () => {
    if (running >= 3) await new Promise<void>(resolve => waiting.push(resolve));
    running++;
    try {
      const saved = await window.catalogCoverCache.get(release.id).catch(() => '');
      if (saved) return saved;
      const verified=verifiedReleaseCovers[release.id]??(release.category==='band'
        ?officialGallery.find(row=>row.name.endsWith(`「${release.name}」`))?.url:undefined);
      if(verified){try{return await window.catalogCoverCache.save(release.id,verified);}catch{/* 官方图暂不可达时再查平台。 */}}
      const artist=release.artist??({band:'ヨルシカ',nbuna:'n-buna',suis:'suis','collab-n':'','collab-s':''}[release.category]);
      if(!artist||!window.streaming?.catalog)return '';
      const rows=await window.streaming.catalog(artist,'album');
      const albumKey=(name:string)=>normalize(baseTitle(name.replace(/ - (Single|EP)$/i,'')));
      const expected=albumKey(release.album||release.name);
      const result=rows.find(row=>albumKey(row.album)===expected&&artistKey(row.artist)===artistKey(artist)&&
        /^https:\/\/is[1-5]-ssl\.mzstatic\.com\//.test(row.cover));
      return result?await window.catalogCoverCache.save(release.id,result.cover):'';
    } catch (error) {
      console.error('专辑封面获取失败：', release.name, error);
      return '';
    } finally { running--; waiting.shift()?.(); }
  })();
  cache.set(release.id, task);
  void task.then(url => { if (!url && cache.get(release.id) === task) cache.delete(release.id); });
  return task;
}
