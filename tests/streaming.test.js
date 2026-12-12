import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {destination,appLink}=require('../src/main/streaming.cjs');
test('Windows app links preserve song IDs, Apple catalog queries and encoded search terms',()=>{
 const id='5eY7692tmgHB9dbmq6wa2M';
 assert.equal(appLink('spotify',destination('spotify',`https://open.spotify.com/intl-tw/track/${id}?si=xyz`)),`spotify:track:${id}`);
 assert.equal(appLink('spotify',destination('spotify','春泥棒 & 雨')),`spotify:search:${encodeURIComponent('春泥棒 & 雨')}`);
 assert.equal(appLink('apple',destination('apple','https://music.apple.com/tw/album/sunny/1?i=23')),'music://music.apple.com/tw/album/sunny/1?i=23');
 assert.equal(appLink('spotify',destination('spotify','https://open.spotify.com/unsupported')),null);
});
const {fillLyrics}=require('../dist/main/collection/fill-lyrics.js');

test('日文特殊字元與平台分享連結正確分流',()=>{
 const term='ヨルシカ / 雨 & 晴る #1';
 const spotify=new URL(destination('spotify',term));
 assert.equal(decodeURIComponent(spotify.pathname),`/search/${term}`);
 assert.equal(new URL(destination('apple',term)).searchParams.get('term'),term);
 assert.equal(new URL(destination('youtube',term)).searchParams.get('q'),term);
 assert.equal(destination('youtube','https://www.youtube.com/watch?v=abc'),'https://music.youtube.com/watch?v=abc');
 assert.throws(()=>destination('apple','https://music.apple.com.example.org/tw'));
 assert.throws(()=>destination('spotify','https://music.apple.com/tw'));
 assert.throws(()=>destination('netease',term));
});
test('自動查詞不覆蓋查詢中匯入的歌詞，不選擇有歧義的版本',async()=>{
 const tracks={original:[]};
 const store={audioForMetadata:()=>({name:'ヨルシカ - 晴る'}),lyrics:()=>({tracks}),
   saveLyrics:(id,language,lines)=>tracks[language]=lines};
 const row={title:'晴る',artist:'Yorushika',id:1,synced:true};
 const online={search:async()=>[row,row],text:async()=>'[00:01.00]test'};
 assert.equal((await fillLyrics(store,online,'a')).lyrics,false);
 online.search=async()=>[row];
 assert.equal((await fillLyrics(store,online,'a')).lyrics,true);
 tracks.original=[];
 online.text=async()=>{tracks.original=['manual'];return '[00:01.00]test';};
 assert.equal((await fillLyrics(store,online,'a')).lyrics,false);
 assert.deepEqual(tracks.original,['manual']);
});
