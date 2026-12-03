import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeJournalContent,decodeJournalEntry,journalTextLimit} from '../src/journal-content.ts';
const entry=content=>({id:'e',kind:'diary',content,private:true,owner_id:'a'});
test('letters retain their identity and full text through the existing content column',()=>{
 const text='亲爱的你：\n\n今天也很爱你。💗';
 const decoded=decodeJournalEntry(entry(encodeJournalContent(text,'letter')));
 assert.equal(decoded.content,text);assert.equal(decoded.journal_type,'letter');
 assert.equal(decoded.private,true);assert.equal(decoded.owner_id,'a');
 assert.equal(encodeJournalContent('普通日记','diary'),'普通日记');
});
test('literal metadata-looking text is escaped and remains a diary after save and reload',()=>{
 const literal=encodeJournalContent('这是一段普通文字','letter');
 const decoded=decodeJournalEntry(entry(encodeJournalContent(literal,'diary')));
 assert.equal(decoded.content,literal);assert.equal(decoded.journal_type,'diary');
 assert.deepEqual(decodeJournalEntry({kind:'wish',content:literal}),{kind:'wish',content:literal});
});
test('new and edited writing fits the existing database length limit without silent truncation',()=>{
 const text='字'.repeat(journalTextLimit);
 assert.ok(encodeJournalContent(text,'letter').length<=20000);
 assert.equal(decodeJournalEntry(entry(encodeJournalContent(text,'letter'))).content,text);
 assert.throws(()=>encodeJournalContent('字'.repeat(20000),'letter'),/过长/);
});
