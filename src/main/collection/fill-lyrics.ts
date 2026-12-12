import type {CollectionStore} from './collection-store';
import type {OnlineLyrics} from '../online/online-lyrics';
import {parseLyrics} from '../../shared/collection';
import {queryFromName} from './auto-metadata';

const key=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/^(yorushika|夜鹿)$/,'ヨルシカ');
export async function fillLyrics(store:CollectionStore,online:OnlineLyrics,id:string){
 const empty={matched:false,lyrics:false,cover:false};
 const record=store.audioForMetadata(id);
 if(!record||store.lyrics(id).tracks.original.length)return empty;
 const {title,artist}=queryFromName(record.name);
 if(!title||!artist)return empty;
 const matches=(await online.search(title,artist)).filter(row=>
   row.synced&&key(row.title)===key(title)&&key(row.artist)===key(artist));
 if(matches.length!==1)return empty;
 const lines=parseLyrics(await online.text(matches[0].id));
 if(!lines.length||record.name!==store.audioForMetadata(id)?.name||store.lyrics(id).tracks.original.length)return empty;
 store.saveLyrics(id,'original',lines);
 return {matched:true,lyrics:true,cover:false};
}
