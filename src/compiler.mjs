import {prepareFormattedDocument} from './formatter-bridge.mjs';
import {INLINE_SOURCE_FIELDS as SOURCE_FIELDS,REPEATED_SOURCE_FIELDS,sourceFieldValue,applySourceDeclarations,parseSourceTime} from './source-fields.mjs';
import {titleRuns} from './title-parts.mjs';
export {citationOptionPolicy,CITATION_OPTION_POLICIES} from './option-policy.mjs';
import {applyTagDeclarations} from './tag-declarations.mjs';
import {optionParts,stripSourceComments} from './notation-options.mjs';
import {authorFields, validAuthorField, applyAuthorFields} from './author-fields.mjs';
import { createCitationMessages } from "./i18n.mjs";
import { defaultClassPrefix, partClassNames, validateClassPrefix } from "./class-names.mjs";
import packageInfo from "../package.json" with { type: "json" };
import { iconMarkup } from "./icons.mjs";
import { groupSiteOccurrences, occurrenceLetter, prepareReferences, siteReturnLabel } from "./reference-features.mjs";
import { canonicalIdentifierKey, fullAuthorName, httpsURL, identifierURL, localRecordId, normalizeIdentifier, normalizeRecord, readCache } from "./records.mjs";

const forms = new Set(["parenthetical", "narrative", "author-only", "suppress-author", "suppress-year"]);
const parentheticalForms = new Set(["parenthetical", "suppress-author", "suppress-year"]);
const annotationNames = { evidence: "Citation evidence", credit: "Citation credit" };
const split = (value, separator) => {
  const parts = [""];
  for (const [token] of value.matchAll(/\\.|"[^"\\]*(?:\\.[^"\\]*)*"|./gsu)) {
    if (token === separator) parts.push("");
    else parts[parts.length - 1] += token;
  }
  return parts.map(part => part.trim());
};
const unescape = value => value.replace(/\\([\\{};|"])/g, "$1");
export const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

function parseItem(text) {
  const [key, ...options] = optionParts(text);
  const identifier = normalizeIdentifier(unescape(key));
  if (!identifier) return null;
  let form = "parenthetical";
  let label = "";
  let hint = "";
  let editorNote;
  let unresolvedText;
  let markerTags;
  const affixes = {};
  const authored = {};
  const sourceFields={},sourceCreatorOrder=[];let sourceTime;
  let formSpecified = false;
  let isolated = false;
  for (const option of options) {
    if (option === "isolated") {
      if (isolated) return null;
      isolated = true;
    } else if (option.startsWith("form:")) {
      const requested = option.slice(5).trim();
      if (formSpecified || !forms.has(requested)) return null;
      form = requested;
      formSpecified = true;
    } else if (option.startsWith("label:")) {
      const match = /^label:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      if (label || !match) return null;
      label = unescape(match[1]).trim();
      if (!label) return null;
    } else if (option.startsWith('unresolved:')) {
      const match=/^unresolved:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      if(unresolvedText!==undefined || !match)return null;
      unresolvedText=unescape(match[1]);
      if(!unresolvedText.trim())return null;
    } else if (option.startsWith("cue:")) {
      const match = /^cue:\s*"((?:\\.|[^"\\])*)"$/.exec(option);
      if (editorNote !== undefined || !match) return null;
      editorNote = unescape(match[1]);
    } else if(option.startsWith('note:'))return null;
    else if (option.startsWith('tags:')) {
      const raw = option.slice(5).trim();
      const quoted = /^"((?:\\.|[^"\\])*)"$/.exec(raw);
      const tags = unescape(quoted ? quoted[1] : raw).split(',').map(tag => tag.trim());
      if (markerTags !== undefined || !tags.every(tag => /^[a-z0-9][a-z0-9-]{0,63}$/.test(tag))) return null;
      markerTags = [...new Set(tags)];
    } else if (/^(prefix|locator):/.test(option)) {
      const colon = option.indexOf(":");
      const field = option.slice(0, colon);
      const raw = option.slice(colon + 1).trim();
      const quoted = /^"((?:\\.|[^"\\])+)"$/.exec(raw);
      if (!raw || Object.hasOwn(affixes, field) || (raw.startsWith('"') && !quoted)) return null;
      affixes[field] = unescape(quoted ? quoted[1] : raw).trim();
      if (!affixes[field]) return null;
    } else if(option.startsWith('time:')) {
      const raw=option.slice(5).trim(),quoted=/^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if(sourceTime||raw.startsWith('"')&&!quoted)return null;
      try{sourceTime=parseSourceTime(unescape(quoted?quoted[1]:raw));}catch{return null;}
    } else if(SOURCE_FIELDS.has(option.slice(0,option.indexOf(':')))) {
      const colon=option.indexOf(':'),field=option.slice(0,colon),raw=option.slice(colon+1).trim(),quoted=/^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if(raw.startsWith('"')&&!quoted||!REPEATED_SOURCE_FIELDS.has(field)&&Object.hasOwn(sourceFields,field))return null;
      const value=unescape(quoted?quoted[1]:raw);
      try{sourceFieldValue(field,value);}catch{return null;}
      if(REPEATED_SOURCE_FIELDS.has(field))(sourceFields[field]||=[]).push(value);else sourceFields[field]=value;
      if(['person','organization'].includes(field))sourceCreatorOrder.push({field,value});
    } else if (authorFields.has(option.slice(0,option.indexOf(':')))) {
      const colon=option.indexOf(':'),field=option.slice(0,colon),raw=option.slice(colon+1).trim();
      const quoted=/^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if(Object.hasOwn(authored,field) || raw.startsWith('"')&&!quoted)return null;
      const value=unescape(quoted?quoted[1]:raw);
      if(!validAuthorField(field,value))return null;
      authored[field]=value;
    } else if (option && !hint) hint = unescape(option);
    else return null;
  }
  if(sourceTime&&affixes.locator)return null;
  return { identifier, form, label, hint, ...(sourceTime&&{time:sourceTime,locator:sourceTime.label,locatorKind:'timestamp'}), ...(Object.keys(sourceFields).length&&{sourceFields,sourceCreatorOrder}), ...(unresolvedText!==undefined && {unresolvedText}), ...(Object.keys(authored).length && {authorFields:authored}), ...(editorNote !== undefined && { editorNote }), ...(markerTags !== undefined && { markerTags }), ...(isolated && { isolated }), ...affixes };
}

function validateKeyword(citationKeyword) {
  if (typeof citationKeyword !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(citationKeyword)) {
    throw new TypeError("Use a lowercase citation keyword.");
  }
}

function parseEndnotes(body, raw) {
  const [, ...options] = optionParts(body);
  const token = { type: "endnotes", raw };
  for (const option of options) {
    if (option === "scope:since-last" && !token.scoped) token.scoped = true;
    else if (option === "heading:none" && token.heading === undefined) token.heading = null;
    else {
      const heading = /^heading:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      const level = /^level:\s*([1-6])$/.exec(option);
      if (heading && heading[1].trim() && token.heading === undefined) token.heading = unescape(heading[1]).trim();
      else if (level && token.level === undefined) token.level = Number(level[1]);
      else return { type: "text", text: raw, malformed: true };
    }
  }
  return token;
}

function* directiveMatches(source,citationKeyword){
 validateKeyword(citationKeyword);
 for(let i=0;i<source.length;i++){
  if(source[i]==='\\'&&/[\\{}]/u.test(source[i+1]||'')){yield Object.assign([source.slice(i,i+2)],{index:i});i++;continue;}
  if(source[i]!=='{')continue;
  let keywordStart=i+1;while(/\s/u.test(source[keywordStart]||''))keywordStart++;
  if(!source.startsWith(citationKeyword,keywordStart))continue;
  const prefix=keywordStart+citationKeyword.length;if(prefix<source.length&&!/[\s}]/u.test(source[prefix]))continue;
  let quoted=false,end=source.length,complete=false;
  for(let j=prefix;j<source.length;j++){if(source[j]==='\\'){j++;continue;}if(source[j]==='"')quoted=!quoted;else if(!quoted&&source[j]==='}'){end=j+1;complete=true;break;}}
  yield Object.assign([source.slice(i,end),citationKeyword,source.slice(prefix,complete?end-1:end)],{index:i,incomplete:!complete});i=end-1;
 }
}
const readerMarker=source=>stripSourceComments(source,{fields:['comment','cue','note']}).text;
// Invalid/incomplete configured markers still need a source-visible diagnostic.
// Only inspect gaps between lexical matches so escaped braces stay literal.
function malformedSpans(source,citationKeyword){
  const starts=new RegExp(`\\{\\s*${citationKeyword}(?=[\\s}]|$)`,'g'),spans=[];
  for(const match of source.matchAll(starts)){
    if(spans.length && match.index<spans.at(-1).end)continue;
    let end=source.length,quoted=false;
    for(let i=match.index+1;i<source.length;i++){if(source[i]==='\\'){i++;continue;}if(source[i]==='"')quoted=!quoted;if(!quoted&&source[i]==='}'){end=i+1;break;}}
    spans.push({start:match.index,end,raw:source.slice(match.index,end)});
  }
  return spans;
}
export function scanCitationMarkers(source, { citationKeyword = "cite", firstOnly=false } = {}) {
  if (typeof source !== "string") throw new TypeError("Supply source text.");
  const markers=[];function* matches(){yield* directiveMatches(source,citationKeyword);yield {index:source.length,0:''};}
  let cursor=0;
  for(const match of matches()){
    for(const span of malformedSpans(source.slice(cursor,match.index),citationKeyword))markers.push({...span,start:cursor+span.start,end:cursor+span.end,token:{type:'text',text:span.raw,raw:span.raw,malformed:true,incomplete:true}});
    if(match[0].startsWith('{'))markers.push({start:match.index,end:match.index+match[0].length,raw:match[0],token:parseDirectives(match[0],{citationKeyword})[0]});
    cursor=match.index+match[0].length;if(firstOnly&&markers.length)break;
  }
  return markers;
}

/** Classify exactly one complete marker using the compiler's grammar. No cache needed. */
export function markerKind(raw, options = {}) {
  if (typeof raw !== 'string') throw new TypeError('Supply a marker string.');
  const text=raw.trim();
  const markers=scanCitationMarkers(text,options);
  if (markers.length !== 1 || markers[0].raw !== text || markers[0].start !== 0) return 'malformed';
  const token=markers[0].token;
  return token?.type === 'endnotes' ? 'endnote' : ['citation','list','nocite','tags','annotation'].includes(token?.type) ? token.type : 'malformed';
}

/** Encode a local record ID for a new marker; existing marker spelling is not rewritten. */
export function formatRecordId(id, { citationKeyword = 'cite', identifierForm = 'minimal' } = {}) {
  validateKeyword(citationKeyword);
  if (!['minimal', 'explicit'].includes(identifierForm)) throw new TypeError('Use minimal or explicit identifierForm.');
  const identifier = typeof id === 'string' && normalizeIdentifier('local:' + id);
  if (identifier?.scheme !== 'local' || identifier.value !== id) throw new TypeError('Supply a valid local record ID.');
  const escaped = id.replace(/[\\"{};|]/g, character => '\\' + character);
  const token = scanCitationMarkers(`{${citationKeyword} ${escaped}}`, { citationKeyword })[0]?.token;
  const unambiguous = token?.type === 'citation' && token.items.length === 1 &&
    token.items[0].identifier.scheme === 'local' && token.items[0].identifier.value === id;
  // Reserve directive names for new writers, including the two directives needing arguments.
  const reserved = ['endnote', 'list', 'nocite', 'tags', ...Object.keys(annotationNames)].includes(id);
  return identifierForm === 'minimal' && unambiguous && !reserved ? escaped : 'local:' + escaped;
}

export function parseDirectives(source, { citationKeyword = "cite" } = {}) {
  validateKeyword(citationKeyword);
  const tokens = [];
  const appendText=value=>{
    let at=0;
    for(const span of malformedSpans(value,citationKeyword)){
      if(span.start>at)tokens.push({type:'text',text:value.slice(at,span.start)});
      tokens.push({type:'text',text:span.raw,raw:span.raw,malformed:true,incomplete:true});at=span.end;
    }
    if(at<value.length)tokens.push({type:'text',text:value.slice(at)});
  };
  let cursor = 0;
  for (const match of directiveMatches(source,citationKeyword)) {
    if (match.index > cursor) appendText(source.slice(cursor,match.index));
    const raw = match[0];
    cursor = match.index + raw.length;
    const commentResult=stripSourceComments(match[2]||'');const bodyText=commentResult.text;
    if(raw.startsWith('{')&&(match.incomplete||!commentResult.valid))tokens.push({type:'text',text:raw,malformed:true,...(match.incomplete&&{incomplete:true})});
    else if (raw.startsWith("\\")) tokens.push({ type: "text", text: raw.slice(1) });
    else if (match[1] === citationKeyword && /^endnote(?:\s+(?=[a-z][a-z0-9-]*:)|\s*\||$)/.test(bodyText.trim())) {
      tokens.push(parseEndnotes(bodyText, raw));
    } else if (/^tags\s/.test(bodyText.trim()) && normalizeIdentifier(unescape(optionParts(bodyText.trim().slice(5))[0]))) {
      const [key,...values]=optionParts(bodyText.trim().slice(5));
      const identifier=normalizeIdentifier(unescape(key));
      const definitions=values.map(value=>{
        const field=/^([a-z0-9][a-z0-9-]{0,63}):\s*"((?:\\.|[^"\\])+)"$/.exec(value);
        return field && {id:field[1],label:unescape(field[2]).trim()};
      });
      if(identifier && definitions.length && definitions.every(value=>value?.label) && new Set(definitions.map(value=>value.id)).size===definitions.length)tokens.push({type:'tags',items:[{identifier}],definitions,raw});
      else tokens.push({type:'text',text:raw,malformed:true});
    } else if (match[1] === citationKeyword && /^(?:list|nocite)\s/.test(bodyText.trim())) {
      const [, type, body] = /^(list|nocite)\s+([\s\S]+)$/.exec(bodyText.trim()) || [];
      const [keys, ...options] = optionParts(body || "");
      const listOptions = {};
      let valid = true;
      for (const option of options) {
        const match = /^(sort|tags|tag-mode|filters):(.+)$/.exec(option);
        if (!match || Object.hasOwn(listOptions, match[1])) { valid = false; break; }
        listOptions[match[1]] = match[2];
      }
      if (listOptions.filters && !['true','false'].includes(listOptions.filters) ||
          listOptions.sort && !["author", "year"].includes(listOptions.sort) ||
          listOptions["tag-mode"] && !["any", "all"].includes(listOptions["tag-mode"]) ||
          listOptions.tags && !listOptions.tags.split(",").every(tag => /^[a-z0-9][a-z0-9-]{0,63}$/.test(tag))) valid = false;
      const identifiers = split(keys, ";").map(key => normalizeIdentifier(unescape(key)));
      if (identifiers.every(Boolean) && valid && (type === "list" || !options.length)) {
        tokens.push({ type, items: identifiers.map(identifier => ({ identifier })), sort: listOptions.sort,
          ...(listOptions.filters && {filters:listOptions.filters==='true'}), ...(listOptions.tags && { tags: listOptions.tags.split(",") }), ...(listOptions["tag-mode"] && { tagMode: listOptions["tag-mode"] }), raw });
      } else tokens.push({ type: "text", text: raw, malformed: true });
    }
    else if (match[1] === citationKeyword && Object.hasOwn(annotationNames, bodyText.trim())) {
      tokens.push({ type: "annotation", name: bodyText.trim(), raw });
    } else {
      const items = split(bodyText, ";").map(parseItem);
      if (items.every(Boolean) && (items.length === 1 || items.every(item => parentheticalForms.has(item.form)) || items.every(item => item.form === "narrative"))) {
        tokens.push({ type: "citation", items, raw });
      } else tokens.push({ type: "text", text: raw, malformed: true });
    }
  }
  if (cursor < source.length) appendText(source.slice(cursor));
  return tokens;
}

const name = author => author.literal || author.family;
// Edited books use their editors as citation byline, without changing author identity.
const citationAuthors = record => record.authors.length ? record.authors : record.type==='book' ? record.editors || [] : [];
const editorOnly = record => record.type==='book' && !record.authors.length && Boolean(record.editors?.length);
const joinPeople = (values,last='and') => values.length<2?values[0]||'':values.length===2?values[0]+' '+last+' '+values[1]:values.slice(0,-1).join(', ')+', '+last+' '+values.at(-1);
const roleNames = people => joinPeople(people.map(person=>fullAuthorName(person)));
const editionText = value => /^\d+$/.test(value) ? value+([11,12,13].includes(Number(value)%100)?'th':({1:'st',2:'nd',3:'rd'}[Number(value)%10]||'th'))+' ed.' : /\bed(?:ition)?\.?$/i.test(value)?value:value+' ed.';
const sortName = record => (record.type === "legislation" ? record.title : citationAuthors(record).map(name).join("\u001f")) || record.title || record.original;
const compare = (a, b) => {
  const left = a.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const right = b.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return left < right ? -1 : left > right ? 1 : 0;
};
const titleFor = record => record.title || record.original || (record.type==='personal_communication'&&record.authors.length?record.authors.map(person=>fullAuthorName(person)).join(', '):'Unresolved citation');
const shortTitle = record => titleFor(record).split(/[:;]/, 1)[0];
const yearFor = record => record.displayDate || record.issued?.[0] || "n.d.";
const suffixFor = (year, suffix, style) => style === "apa" && year === "n.d." && suffix ? `-${suffix}` : suffix;
const originalYear = record => record.originalIssued?.[0];
const hasReprintDate = record => originalYear(record) < record.issued?.[0];
const bibliographyYear = (record, style) =>
  (style === "chicago-author-date" && hasReprintDate(record) ? originalYear(record) : record.issued?.[0]) ?? 0;
function citationYear(record, suffix, style, bibliography = false, reprintYear = "both") {
  const year = yearFor(record);
  const dated = year + suffixFor(year, suffix, style);
  if (!hasReprintDate(record)) return dated;
  if (style === "chicago-author-date") {
    if (bibliography) return `(${originalYear(record)}) ${dated}`;
    if (reprintYear === "original") return `${originalYear(record)}${suffix}`;
    if (reprintYear === "edition") return dated;
    return `[${originalYear(record)}] ${dated}`;
  }
  if (!bibliography && ["apa", "default", "harvard"].includes(style)) return `${originalYear(record)}/${dated}`;
  return dated;
}
const suffixAt = index => index < 26 ? String.fromCharCode(97 + index) : suffixAt(Math.floor(index / 26) - 1) + suffixAt(index % 26);

export function authorLabel(record, narrative = false) {
  const names = citationAuthors(record).map(name);
  if (!names.length) return titleFor(record);
  if (names.length === 1) return names[0];
  if (names.length === 2) return names.join(narrative ? " and " : " & ");
  return `${names[0]} et al.`;
}

const hasDefaultCitationText = (record, suffix) =>
  record.citationText && (!suffix || record.citationText.includes(` (${yearFor(record)}).`));

function defaultBibliographyParts(record,suffix=''){
 if(record.state==='unresolved')return [{text:titleFor(record)}];
 const year=yearFor(record);
 if(hasDefaultCitationText(record,suffix))return [{text:record.citationText.replace(` (${year}).`,` (${year}${suffix}).`)}];
 const names=citationAuthors(record).map(author=>{if(author.literal)return author.literal;const initials=author.given?.match(/\p{L}[\p{L}\p{M}]*/gu)?.map(p=>`${[...p][0]}.`).join(' ');return [author.family,initials,author.suffix].filter(Boolean).join(', ');});
 const authors=names.length>1?`${names.slice(0,-1).join(', ')}, & ${names.at(-1)}`:names[0];
 const parts=[],add=text=>parts.push({text});if(authors)add(`${authors} (${year}${suffix}). `);
 if(record.type==='personal_communication'&&!record.title){add((record.medium||'Personal communication')+'.');return parts;}
 parts.push(...titleRuns({...record,title:titleFor(record)},'title',['book','report','thesis'].includes(record.type)?'italic':undefined));add('.');
 if(!authors)add(` (${year}${suffix}).`);
 const hasJournal=Boolean(record.containerTitle||record.volume||record.pages||record.articleNumber);
 if(hasJournal){add(' ');if(record.containerTitle)parts.push(...titleRuns(record,'containerTitle','italic'));const rest=[record.volume+(record.issue?`(${record.issue})`:''),record.pages||record.articleNumber].filter(Boolean);if(rest.length)add((record.containerTitle?', ':'')+rest.join(', '));add('.');}
 else if(record.publisher)add(` ${record.publisher}.`);
 const url=identifierURL(record.identifiers.find(id=>id.scheme==='doi'));if(url)add(' '+url);
 return parts;
}

function chicagoBibliography(record, suffix) {
  const { type, containerTitle, publisher, edition } = record;
  const authors=citationAuthors(record);
  if (type === "legislation") {
    const citation = [record.legalCitation || [record.number, record.session].filter(Boolean).join(", "), record.jurisdiction].filter(Boolean);
    const url = identifierURL(record.identifiers.find(item => item.scheme === "url"));
    return [{ text: `${titleFor(record)}. ${yearFor(record)}${suffix}.${citation.length ? ` ${citation.join(", ")}.` : ""}${url ? ` ${url}` : ""}` }];
  }
  const parts = [];
  const add = (text, emphasis) => parts.push(emphasis ? { text, emphasis } : { text });
  const addTitle=(field,emphasis)=>parts.push(...titleRuns(record,field,emphasis));
  if (authors.length) {
    const names = authors.slice(0, authors.length > 6 ? 3 : 6).map((author, index) => fullAuthorName(author, index === 0));
    const head = names.slice(0, -1).join(", ");
    let byline = names.length === 1 ? names[0]
      : authors.length > 6 ? `${names.join(", ")}, et al`
      : `${head}${names.length > 2 ? "," : ""} and ${names.at(-1)}`;
    if(editorOnly(record))byline+=authors.length===1?', ed.':', eds.';
    add(`${byline}${/[.?!]$/.test(byline) ? "" : "."} ${citationYear(record, suffix, "chicago-author-date", true)}. `);
  }
  const title = titleFor(record);
  const quoted = ["article-journal", "article", "chapter", "webpage", "thesis"].includes(type);
  if (quoted) {add("“");addTitle("title");add(`${/[.?!]$/.test(title)?"":"."}”`);}
  else {
    addTitle("title", "italic");
    if (!/[.?!]$/.test(title)) add(".");
  }
  if (!authors.length) add(` ${citationYear(record, suffix, "chicago-author-date", true)}.`);
  if (containerTitle) {
    add(type === "chapter" ? " In " : " ");
    addTitle("containerTitle", "italic");
    if(type==="chapter"&&record.editors?.length)add(`, edited by ${roleNames(record.editors)}`);
    if (record.volume) add(` ${record.volume}`);
    if (record.issue) add(` (${record.issue})`);
    if (record.pages || record.articleNumber) add(`${type === "chapter" ? ", " : ": "}${record.pages || record.articleNumber}`);
    add(".");
  }
  if(record.releaseVersion)add(` Version ${record.releaseVersion}.`);
  if(record.translators?.length)add(` Translated by ${roleNames(record.translators)}.`);
  if(type!=="chapter"&&!editorOnly(record)&&record.editors?.length)add(` Edited by ${roleNames(record.editors)}.`);
  if (edition) add(` ${editionText(edition).replace(/\.$/, "")}.`);
  if (publisher) add(` ${publisher.replace(/\.$/, "")}.`);
  const url = identifierURL(record.identifiers.find(item => item.scheme === "doi" || item.scheme === "url"));
  if (url) add(` ${url}`);
  return parts;
}

const citationStyles = new Set(["default", "chicago-author-date", "apa", "mla", "harvard", "vancouver"]);

function webpageReferenceURL(record) {
  const identifier = record.identifiers.find(id => id.scheme === "doi") || record.identifiers.find(id => id.scheme === "url");
  if (identifier) return identifierURL(identifier);
  const publisherURLs = new Set(record.locations.filter(location => location.kind === "publisher").map(location => location.url));
  return publisherURLs.size === 1 ? httpsURL(publisherURLs.values().next().value) : "";
}

function styledBibliography(record, suffix, style) {
  const parts = [];
  const add = (text, emphasis) => parts.push(emphasis ? { text, emphasis } : { text });
  const addTitle=(field,emphasis)=>parts.push(...titleRuns((style==="apa"&&record.apaTitle&&field==="title"?{...record,title:record.apaTitle,titleParts:[]}:record),field,emphasis));
  const { containerTitle, volume, issue, publisher, publisherPlace, edition } = record;
  const authors=citationAuthors(record);
  const title = style === "apa" && record.apaTitle || titleFor(record);
  const year = citationYear(record, suffix, style, true);
  const pages = record.pages || record.articleNumber;
  const apa = style === "apa";
  const webpage = record.type === "webpage" && (apa || style === "default");
  const url = webpage ? webpageReferenceURL(record)
    : identifierURL(record.identifiers.find(id => ["doi", "url"].includes(id.scheme)));
  const initials = (given, separator = ". ") => (given?.match(/\p{L}[\p{L}\p{M}]*/gu) || [])
    .map(word => [...word][0]).join(separator);
  const abbreviated = author => author.literal || [author.family, author.given && `${initials(author.given)}.`, author.suffix].filter(Boolean).join(", ");
  const period = text => /[.?!]$/.test(text) ? text : `${text}.`;
  const locator = pages && `${/[-–—]/.test(pages) ? "pp." : "p."} ${pages}`;
  if (style === "vancouver") {
    const ordinal = { II: "2nd", III: "3rd", IV: "4th", V: "5th", VI: "6th", VII: "7th", VIII: "8th", IX: "9th", X: "10th" };
    const names = authors.slice(0, 6).map(author => author.literal ||
      [author.family, initials(author.given, ""), Object.hasOwn(ordinal, author.suffix) ? ordinal[author.suffix] : author.suffix?.replace(/\.$/, "")].filter(Boolean).join(" "));
    if (names.length) add(`${names.join(", ")}${authors.length > 6 ? ", et al" : ""}. `);
    addTitle("title");if(!/[.?!]$/.test(title))add(".");
    if (containerTitle) {
      const journal = period(record.containerAbbreviation || containerTitle);
      const issueText = issue ? `(${issue})` : "";
      if(record.containerTitleParts?.length&&!record.containerAbbreviation){add(" ");addTitle("containerTitle");if(!/[.?!]$/.test(containerTitle))add(".");add(` ${year}${volume || issue ? `;${volume}${issueText}` : ""}${pages ? `:${pages}` : ""}.`);}else add(` ${journal} ${year}${volume || issue ? `;${volume}${issueText}` : ""}${pages ? `:${pages}` : ""}.`);
    } else {
      if (edition) add(` ${period(edition)}`);
      add(` ${publisherPlace || "[place unknown]"}: ${publisher || "[publisher unknown]"}; ${year}.`);
    }
    const doi = record.identifiers.find(item => item.scheme === "doi");
    if (doi) add(` doi: ${doi.value}`);
    if (hasReprintDate(record)) add(` Originally published ${originalYear(record)}.`);
    return parts;
  }
  if (style === "mla") {
    if (authors.length) {
      const byline = fullAuthorName(authors[0], true);
      add(`${byline}${authors.length > 2 ? ", et al" : authors.length === 2 ? `, and ${fullAuthorName(authors[1])}` : ""}. `);
    }
    if (containerTitle) {
      add("“");addTitle("title");add(`${/[.?!]$/.test(title)?"":"."}” `);
      addTitle("containerTitle", "italic");
      const details = [volume && `vol. ${volume}`, issue && `no. ${issue}`, record.issued && year, locator, url].filter(Boolean);
      add(details.length ? period(`, ${details.join(", ")}`) : ".");
    } else {
      addTitle("title", "italic");
      const details = [edition, publisher, record.issued && year, url].filter(Boolean);
      add(details.length ? `. ${period(details.join(", "))}` : ".");
    }
    if (hasReprintDate(record)) add(` Originally published ${originalYear(record)}.`);
    return parts;
  }
  const names = authors.map(abbreviated);
  if (names.length) {
    const tail = names.at(-1);
    const byline = apa && names.length > 20 ? `${names.slice(0, 19).join(", ")}, … ${tail}` :
      names.length === 1 ? tail : `${names.slice(0, -1).join(", ")}${apa || webpage ? ", &" : " and"} ${tail}`;
    const role=editorOnly(record)?(authors.length===1?" (Ed.).":" (Eds.)."):"";
    add(apa || webpage ? `${role?byline+role:period(byline)} (${year}). ` : `${byline} (${year}) `);
  }
  if (webpage) {
    addTitle("title", "italic");
    if (!/[.?!]$/.test(title)) add(".");
    if (!names.length) add(` (${year}).`);
    const site = containerTitle || publisher;
    const sameAsAuthor = site && authors.length === 1 && authors[0].literal && compare(authors[0].literal, site) === 0;
    if (site && !sameAsAuthor) add(` ${period(site)}`);
  } else if (apa && record.type==='chapter' && containerTitle) {
    addTitle('title');add(`${/[.?!]$/.test(title)?'':'.'}${!names.length?` (${year}).`:''} `);
    if(record.translators?.length){const translated=record.translators.map(person=>person.literal||[person.given&&`${initials(person.given)}.`,person.family].filter(Boolean).join(' '));add(`(${joinPeople(translated,'&')}, Trans.). `);}
    add('In ');
    if(record.editors?.length){const names=record.editors.map(person=>person.literal || [person.given&&`${initials(person.given)}.`,person.family].filter(Boolean).join(' '));add(`${joinPeople(names,'&')} (${names.length===1?'Ed.':'Eds.'}), `);}
    addTitle('containerTitle','italic');
    const details=[edition&&editionText(edition),pages&&`pp. ${pages}`].filter(Boolean);if(details.length)add(` (${details.join(', ')})`);add('.');if(publisher)add(` ${period(publisher)}`);
  } else if (containerTitle) {
    if(apa){addTitle("title");add(`${/[.?!]$/.test(title)?"":"."} `);}else{add("‘");addTitle("title");add("’, ");}
    if (!names.length) add(`(${year})${apa ? "." : ","} `);
    if(!record.containerTitleParts?.length)add(apa && volume ? `${containerTitle}, ${volume}` : containerTitle,"italic");else{addTitle("containerTitle","italic");if(apa&&volume)add(`, ${volume}`,"italic");}
    if (!apa && volume) add(`, ${volume}`);
    if (issue) add(`${apa ? "" : " "}(${issue})`);
    if (pages) add(`, ${apa ? record.pages || `Article ${record.articleNumber}` : record.pages ? locator : `article ${record.articleNumber}`}`);
    add(".");
  } else {
    addTitle("title", "italic");
    const apaRoleNames=people=>joinPeople(people.map(person=>person.literal || [person.given&&`${initials(person.given)}.`,person.family].filter(Boolean).join(' ')),'&');
    const titleDetails=apa?[
      !editorOnly(record)&&record.editors?.length&&`${apaRoleNames(record.editors)}, ${record.editors.length===1?'Ed.':'Eds.'}`,
      record.translators?.length&&`${apaRoleNames(record.translators)}, Trans.`,
      record.releaseVersion&&'Version '+record.releaseVersion,edition&&editionText(edition)
    ].filter(Boolean):[edition,record.releaseVersion&&'Version '+record.releaseVersion].filter(Boolean);
    if (titleDetails.length) add(apa ? ` (${titleDetails.join('; ')})` : `. ${titleDetails.join('; ')}`);
    if (!/[.?!]$/.test(edition || title)) add(".");
    if (!names.length) add(` (${year}).`);
    if (publisher) add(` ${!apa && publisherPlace ? `${publisherPlace}: ` : ""}${period(publisher)}`);
  }
  if (url && webpage) parts.push({ text: " " }, { text: url, href: url });
  else if (url) add(` ${apa ? "" : "Available at: "}${url}`);
  if (hasReprintDate(record)) add(` (Original work published ${originalYear(record)})`);
  return parts;
}

function mediaBibliography(record, suffix, style) {
  const parts = [];
  const add = text => { if (text) parts.push({ text }); };
  const title = titleFor(record);
  const creators = citationAuthors(record).map((author, index) => fullAuthorName(author, style === "chicago-author-date" && index === 0));
  const creator = [record.creatorAttribution, creators.join(" and ")].filter(Boolean).join(" ");
  const year = citationYear(record, suffix, style, true);
  if (creator) add(style === "chicago-author-date" ? `${creator}. ${year}. ` : `${creator}. (${year}). `);
  parts.push(...titleRuns(record,"title","italic"));
  if (!/[.?!]$/.test(title)) add(".");
  if (!creator) add(style === "chicago-author-date" ? ` ${year}.` : ` (${year}).`);
  if (record.medium) add(` ${record.medium.replace(/\.$/, "")}.`);
  if (record.dimensions) add(` ${record.dimensions.replace(/\.$/, "")}.`);
  if (record.holdingInstitution) add(` ${record.holdingInstitution.replace(/\.$/, "")}.`);
  if (record.accession) add(` ${record.accession}.`);
  if (record.platform) add(` ${record.platform.replace(/\.$/, "")}.`);
  const href = identifierURL(record.identifiers.find(id => id.scheme === "doi")) ||
    identifierURL(record.identifiers.find(id => id.scheme === "url")) ||
    (record.locations.filter(location => location.kind === "publisher").length === 1 ? record.locations.find(location => location.kind === "publisher").url : "");
  if (href) parts.push({ text: " " }, { text: href, href });
  return parts;
}

function bibliographyParts(record, suffix, style) {
  if (record.state === "unresolved") return [{ text: titleFor(record) }];
  if (record.citationParts?.length) {
    if (!suffix || style === "mla" || style === "vancouver") return record.citationParts;
    const year = String(yearFor(record));
    const marker = style === "chicago-author-date" ? `${year}.` : `(${year})`;
    const text = record.citationParts.map(part => part.text).join("");
    const at = text.indexOf(marker);
    if (at >= 0) {
      const insertion = at + marker.indexOf(year) + year.length;
      let offset = 0;
      return record.citationParts.map(part => {
        const local = insertion - offset;
        offset += part.text.length;
        return local > 0 && local <= part.text.length
          ? { ...part, text: part.text.slice(0, local) + suffixFor(year, suffix, style) + part.text.slice(local) } : part;
      });
    }
  }
  if (["artwork", "image"].includes(record.type) && !(style === "default" && hasDefaultCitationText(record, suffix))) {
    return mediaBibliography(record, suffix, style);
  }
  if (style === "chicago-author-date") return chicagoBibliography(record, suffix);
  if (style !== "default" || record.type === "webpage" && !hasDefaultCitationText(record, suffix)) {
    return styledBibliography(record, suffix, style);
  }
  const parts=defaultBibliographyParts(record,suffix);
  if(hasReprintDate(record))parts.push({text:` (Original work published ${originalYear(record)})`});
  return parts;
}

export function bibliographyText(record, suffix = "", style = "default") {
  return bibliographyParts(record, suffix, style).map(part => part.text).join("");
}

const nameKey = value => (value || "").normalize("NFKC").toLowerCase();
const identity = author => author.id
  ? JSON.stringify([author.id])
  : JSON.stringify([author.literal, author.family, author.given, author.suffix].map(nameKey));

function styleAuthor(record, style, narrative = false, shared = new Map()) {
  if (record.inlineAuthor) return record.inlineAuthor;
  if (record.type === "legislation") return titleFor(record);
  if (style === "chicago-author-date" && citationAuthors(record).length) {
    const names = citationAuthors(record).map(author => {
      if (author.literal) return author.short || author.literal;
      const initials = author.given?.match(/\p{L}[\p{L}\p{M}]*/gu)?.map(word => `${[...word][0]}.`).join(" ");
      return shared.get(nameKey(author.family))?.has(identity(author)) && initials ? `${initials} ${author.family}` : author.family;
    });
    return names.length > 2 ? `${names[0]} et al.` : names.join(" and ");
  }
  if (style === "harvard" && citationAuthors(record).length === 3) {
    const [first, second, third] = citationAuthors(record).map(name);
    return `${first}, ${second} and ${third}`;
  }
  return authorLabel(record, narrative || ["chicago-author-date", "harvard", "mla"].includes(style));
}

function pageLocator(item, style) {
  let location = item.locator;
  if (["apa", "harvard", "vancouver"].includes(style) && /^\d+(?:\s*[-–—]\s*\d+)?$/.test(location || "")) {
    location = `${/[-–—]/.test(location) ? "pp." : "p."} ${location}`;
  }
  return location ? `, ${location}` : "";
}

const provisionalCue=(record,item)=>record.state!=='resolved'?(item.editorNote||'').replace(/\s+/gu,' ').trim():'';

function inlineText({ record, suffix, number, titleLabel, chicagoAuthor }, item, style, reprintYear, messages = createCitationMessages()) {
  const cue=provisionalCue(record,item);
  if(cue)return `${item.prefix?item.prefix+' ':''}${cue}${pageLocator(item,style)}`;
  if(record.state!=='resolved' && (item.unresolvedText || record.unresolvedText))return item.unresolvedText || record.unresolvedText;
  if (item.label) return item.label;
  const qualify = text => `${item.prefix ? item.prefix + " " : ""}${text}`;
  if (style === "vancouver") return qualify(`${number}${pageLocator(item, style)}`);
  if (record.state === "unresolved") return qualify(item.hint || messages.text("ui.unresolved"));
  const year = citationYear(record, suffix, style, false, reprintYear);
  let author = chicagoAuthor ?? styleAuthor(record, style, item.form !== "parenthetical");
  if (style === "mla") {
    const location = [titleLabel, item.locator].filter(Boolean).join(" ");
    if (item.form === "suppress-author") return qualify(location || shortTitle(record));
    if (item.form === "narrative") return qualify(location ? `${author} (${location})` : author);
    if (titleLabel) author = citationAuthors(record).length ? `${author}, ${titleLabel}` : titleLabel;
    return qualify([author, item.form !== "author-only" && item.locator].filter(Boolean).join(" "));
  }
  const locator = pageLocator(item, style);
  if (item.form === "narrative") return qualify(`${author} (${year}${locator})`);
  if (item.form === "suppress-author") return qualify(year + locator);
  if (["author-only", "suppress-year"].includes(item.form)) return qualify(author + locator);
  const separator = style === "chicago-author-date" ? " " : ", ";
  return qualify(`${author}${separator}${year}${locator}`);
}

function iconLink(part, url, label, icon, title = label, attributes = "", text = "") {
  return `<a ${part("icon")} href="${escapeHTML(url)}" aria-label="${escapeHTML(label)}" title="${escapeHTML(title)}"${attributes}>${escapeHTML(text)}${icon ? iconMarkup(icon) : ""}</a>`;
}

function destinationEntries(record, messages = createCitationMessages()) {
  const links = new Map();
  const services = new Map();
  const identifierIcons = { isbn: "book", pmid: "article", pmcid: "repository", arxiv: "external" };
  for (const id of record.identifiers) {
    const label = id.scheme === "isbn" ? messages.text('ui.lookupISBN') : id.scheme === "url" ? messages.text('ui.openSource') : messages.text('ui.openIdentifier',{scheme:id.scheme.toUpperCase()});
    links.set(identifierURL(id), { label, icon: identifierIcons[id.scheme] || "link", ...(id.scheme === "isbn" && { provider: "WorldCat" }) });
  }
  const kinds = {
    publisher: [messages.text('access.action.publisher'), "publisher"], repository: [messages.text('access.action.repository'), "repository"],
    pdf: [messages.text('access.action.pdf'), "pdf"], preprint: [messages.text('access.action.preprint'), "pdf"], status: [messages.text('ui.status'), "status"],
    "full-text": ["Read full text at", "article"], library: ["Find at", "library"]
  };
  for (const location of record.locations) {
    const [action, icon] = kinds[location.kind];
    if (["library", "full-text"].includes(location.kind)) {
      if (links.get(location.url)?.provider?.toLowerCase() === location.provider.toLowerCase()) links.delete(location.url);
      services.set(JSON.stringify([location.url, location.provider.toLowerCase()]), [
        location.url, { label: messages.text(location.kind === 'library' ? 'access.action.library' : 'access.action.full-text',{service:location.provider}), icon, provider: location.provider }
      ]);
      continue;
    }
    if (links.has(location.url)) continue;
    const label = location.version ? `${action} (${location.version})` : action;
    links.set(location.url, { label, icon, download: location.kind === "pdf" || location.kind === "preprint" && /\.pdf(?:[?#]|$)/i.test(location.url) });
  }
  return [...links, ...services.values()].filter(([url]) => url).map(([href, details]) => ({ href, ...details }));
}

function destinations(record, part, messages) {
  return destinationEntries(record, messages).map(({ href: url, label, icon, download, provider }) =>
    iconLink(part, url, label, icon, `${label}\n${url}`, ` target="_blank" rel="noopener noreferrer"${download ? ' download=""' : ""}${provider ? ` data-ci-access-provider="${escapeHTML(provider)}"` : ""}`)
  ).join("");
}

function occurrenceContext(block, index, item, record, messages) {
  const nearby = offset => block[index + offset]?.type === "text" ? block[index + offset].text : "";
  const { leadingContext = "", trailingContext = "" } = block[index];
  const compact = text => text.replace(/\s+/g, " ").trim();
  const before = compact(leadingContext + nearby(-1));
  const after = compact(nearby(1) + trailingContext);
  const citation = provisionalCue(record,item) || item.label || (record.state === "unresolved" ? messages.text("ui.unresolved") : authorLabel(record));
  const lead = before.length > 72 ? `…${before.slice(-72).replace(/^\S+\s+/, "")}` : before;
  const tail = after.length > 36 ? `${after.slice(0, 36).replace(/\s+\S*$/, "")}…` : after;
  return [lead, `[${citation}]`, tail].filter(Boolean).join(" ").replace(/\s+([.,;:!?])/g, "$1");
}

function annotationContent(name, namespace, records, part, messages) {
  const annotationTitle = messages.text("ui." + name);
  let content;
  if (name === "credit") {
    const repository = httpsURL(packageInfo.repository.url.replace(/^git\+/, "").replace(/\.git$/, ""));
    const author = packageInfo.author;
    const citation = `Cox, R. (2026). cite.inator (Version ${packageInfo.version}) [Computer software]. ${repository}`;
    content = `<p>${escapeHTML(messages.text('ui.software'))}</p><p>${escapeHTML(messages.text('ui.softwareLicense'))}</p><h3>${escapeHTML(messages.text('ui.citeSoftware'))}</h3><p>${escapeHTML(citation)}</p><p><a href="${escapeHTML(httpsURL(author.url))}">${escapeHTML(author.name)} (ORCID)</a> · <a href="${escapeHTML(repository)}">${escapeHTML(messages.text('ui.repository'))}</a></p>`;
  } else {
    const sources = records.map(record => ({
      title: titleFor(record), state: record.state, identifiers: record.identifiers,
      ...(record.relatedIdentifiers && { relatedIdentifiers: record.relatedIdentifiers }),
      ...(record.originalIssued && { issued: record.issued, originalIssued: record.originalIssued }),
      version: record.version, retrievedAt: record.retrievedAt, provenance: record.provenance,
      ...(record.note && { note: record.note })
    }));
    content = `<pre data-ci-evidence-details tabindex="0" aria-label="${escapeHTML(messages.text('ui.sourceMetadata'))}">${escapeHTML(JSON.stringify(sources, null, 2))}</pre>`;
  }
  return `<section ${part("annotation-content")} id="${namespace}-${name}" tabindex="-1" aria-label="${escapeHTML(annotationTitle)}"><h2>${escapeHTML(annotationTitle)}</h2><div data-ci-annotation-body>${content}</div></section>`;
}

export function createCitationCompiler({ citationKeyword = "cite", classPrefix = defaultClassPrefix, ...defaults } = {}) {
  validateKeyword(citationKeyword);
  validateClassPrefix(classPrefix);
  return {
    parse: source => parseDirectives(source, { citationKeyword }),
    compile: (source, cache, options) => compileCitations(source, cache, { ...defaults, ...options, citationKeyword, classPrefix })
  };
}

export function splitCitationParagraphs(source,options={}){
 const markers=scanCitationMarkers(source,options);const paragraphs=[];let cursor=0,index=0;
 for(const match of source.matchAll(/\r?\n(?:[ \t]*\r?\n)+/g)){while(markers[index]&&markers[index].end<=match.index)index++;if(markers[index]&&markers[index].start<=match.index&&markers[index].end>match.index)continue;paragraphs.push(source.slice(cursor,match.index));cursor=match.index+match[0].length;}
 paragraphs.push(source.slice(cursor));return paragraphs;
}
export function compileCitations(source, cache, options = {}) {
  const { citationKeyword } = options;
  const paragraphs = Array.isArray(source) ? source : typeof source === "string" ? splitCitationParagraphs(source.trim(),{citationKeyword}) : null;
  if (!paragraphs || !paragraphs.every(paragraph => typeof paragraph === "string")) throw new TypeError("Supply text or an array of paragraphs.");
  const blocks = paragraphs.map(block => parseDirectives(block, { citationKeyword }));
  return compileCitationBlocks(blocks, cache, options);
}

// The markup adapter supplies trusted markup tokens and text-node edits.
function safeFallback(value) {
  if (!value || /[\u0000-\u0020\u007f\\]/.test(value)) return "";
  const absolute = httpsURL(value);
  if (absolute) return absolute;
  if (value.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(value)) return "";
  return value;
}

function renderBibliographyPart({ text, emphasis, href, strong }) {
  const escaped = escapeHTML(text);
  let formatted = emphasis === "italic" ? `<em>${escaped}</em>` : emphasis === "bold" ? `<strong>${escaped}</strong>` : escaped;
  if(strong)formatted=`<strong>${formatted}</strong>`;
  const value = href ? `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${formatted}</a>` : formatted;
  return value;
}

export function compileCitationBlocks(blocks, cache, options) {
  return compileBlocks(blocks, cache, options);
}

export function planCitationOccurrences(occurrences, cache, { namespace, citationStyle, reprintYear, suffixScope, ...referenceOptions } = {}) {
  if (!namespace) throw new TypeError("A structured citation plan requires a document namespace.");
  if (!Array.isArray(occurrences)) throw new TypeError("Supply an ordered array of citation occurrences.");
  const keys = new Set();
  const blocks = occurrences.map(({ occurrenceId, recordId, form = "parenthetical", ...fields }) => {
    if (typeof occurrenceId !== "string" || !/^[a-z0-9][a-z0-9.-]{0,159}$/.test(occurrenceId) || keys.has(occurrenceId)) {
      throw new TypeError(`Expected a unique stable citation occurrence ID: ${occurrenceId}.`);
    }
    if (typeof recordId !== "string" || !/^[a-z0-9][a-z0-9.-]{0,159}$/.test(recordId)) {
      throw new TypeError("A structured citation occurrence requires a local record ID.");
    }
    if (!forms.has(form)) throw new TypeError("Unknown citation form.");
    const item = { occurrenceId, identifier: { scheme: "local", value: recordId }, form };
    for (const name of ["label", "locator", "locatorKind", "prefix", "suffix", "context"]) {
      if (fields[name] === undefined) continue;
      if (typeof fields[name] !== "string") throw new TypeError(`Citation occurrence ${name} must be text.`);
      item[name] = fields[name].trim();
    }
    if(item.locatorKind&&!item.locator&&fields.time===undefined)throw new TypeError('Supply a locator with its kind.');
    if(fields.time!==undefined){if(item.locator)throw new TypeError('Use time or locator, not both.');item.time=parseSourceTime(fields.time);item.locator=item.time.label;item.locatorKind='timestamp';}
    keys.add(occurrenceId);
    return [{ type: "citation", items: [item] }];
  });
  return compileBlocks(blocks, cache, { ...referenceOptions, namespace, citationStyle, reprintYear, suffixScope }, true);
}

function compileBlocks(blocks, cache, {
  namespace = "cit", classPrefix = defaultClassPrefix, citationStyle = "default",
  endnotesHeading, locale, strings, markup = false, closingMarkup = "",
  references = "endnotes", isolatedHref, reprintYear = "both", suffixScope = "fragment",
  inspectAppearance = "text", inspectPlacement = "after", inspectIcon, inspectIconMode = "image",
  siteOccurrences, occurrences, siteOrigin, tagCatalogue, listItemTags, listFilters = false, inlineTags = false, referenceItemPrefix, formatter
} = {}, structured = false) {
  const messages = createCitationMessages({locale,strings});
  endnotesHeading ??= messages.text("ui.endnotes");
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(namespace)) throw new TypeError("Use a stable lowercase document namespace.");
  if (referenceItemPrefix !== undefined && typeof referenceItemPrefix !== "function") throw new TypeError("referenceItemPrefix must be a function.");
  validateClassPrefix(classPrefix);
  if (!citationStyles.has(citationStyle)) throw new TypeError("Unknown citation style.");
  if (typeof endnotesHeading !== "string" || !endnotesHeading.trim()) throw new TypeError("Supply a nonempty endnotes heading.");
  if (typeof listFilters !== 'boolean' && (!listFilters || typeof listFilters !== 'object' || Array.isArray(listFilters))) throw new TypeError('Use a boolean or thresholds object for listFilters.');
  const filterThresholds = typeof listFilters === 'object' ? { minItems: 6, minTags: 2, ...listFilters } : { minItems: 0, minTags: 1 };
  if (![filterThresholds.minItems, filterThresholds.minTags].every(value => Number.isSafeInteger(value) && value >= 0)) throw new TypeError('Filter thresholds must be nonnegative integers.');
  if (![false, true, 'marker'].includes(inlineTags)) throw new TypeError('Use false, true or marker for inlineTags.');
  if (!["text", "icon"].includes(inspectAppearance) || !["before", "after"].includes(inspectPlacement)) throw new TypeError("Choose text or icon inspection, before or after the reference.");
  if (!["image", "mask"].includes(inspectIconMode)) throw new TypeError("Choose image or mask for inspectIconMode.");
  if (inspectIcon !== undefined && !safeFallback(inspectIcon)) throw new TypeError("Supply a safe inspect icon URL.");
  if (!["endnotes", "isolated"].includes(references)) throw new TypeError("Use endnotes or isolated references.");
  if (!["fragment", "cache"].includes(suffixScope)) throw new TypeError("Use fragment or cache for suffixScope.");
  if (!["original", "edition", "both"].includes(reprintYear)) throw new TypeError("Use original, edition, or both for reprintYear.");
  if (isolatedHref !== undefined && (typeof isolatedHref !== "string" || !safeFallback(isolatedHref.replaceAll("{id}", "record")))) {
    throw new TypeError("Use an HTTPS URL or a relative path for isolatedHref.");
  }
  const prefixAttribute = classPrefix === defaultClassPrefix ? "" : ` data-citation-prefix="${classPrefix}"`;
  const structuredPrefix = `citation_${namespace.length}-${namespace}`;
  const part = names => `class="${partClassNames(classPrefix, names).join(" ")}" data-citation-part="${names}"${prefixAttribute}`;
  const index = readCache(cache);
  applySourceDeclarations(blocks,index);
  applyAuthorFields(blocks,index,{suffixScope});
  const used = new Map();
  const diagnostics = [];
  const tagOptions=applyTagDeclarations(blocks,index,{tagCatalogue,listItemTags},diagnostics);
  const features = prepareReferences({ siteOccurrences, occurrences, siteOrigin, ...tagOptions }, diagnostics);
  const missing = new Map();
  const markerFor = block => {
    const tokens = block.filter(token => token.type !== "text" || token.text.trim());
    return tokens.length === 1 && tokens[0].type === "endnotes" ? tokens[0] : null;
  };
  const scoped = references !== "isolated" && blocks.some(block => markerFor(block)?.scoped);
  let scope = 0;
  let nextReferenceNumber = 1;
  const localEntries = new Map();
  const includeInNotes = (entry, scope) => {
    if (!localEntries.has(scope)) localEntries.set(scope, new Map());
    const local = localEntries.get(scope);
    if (!local.has(entry.record.id)) local.set(entry.record.id, []);
    return local.get(entry.record.id);
  };
  for (const block of blocks) {
    const marker = markerFor(block);
    if (scoped && marker) {
      marker.scope = scope++;
      continue;
    }
    for (const [indexInBlock, token] of block.entries()) {
      if (token.malformed) diagnostics.push({ state: "malformed", code: 'citation-malformed', source: readerMarker(token.text) });
      if (token.misplaced) diagnostics.push({ state: "misplaced-directive", source: readerMarker(token.text) });
      if (!["citation", "list", "nocite"].includes(token.type)) continue;
      if (token.type === "list" && block.some(other => other !== token && (other.type !== "text" || other.text.trim()))) continue;
      if (token.type === "list" && token.tags) token.items = token.items.filter(item => {
        const record = item.identifier.scheme === 'local' ? index.byId.get(item.identifier.value) : index.byIdentifier.get(canonicalIdentifierKey(item.identifier));
        if (!record) diagnostics.push({ state: 'unresolved', code: 'citation-unresolved', identifier: canonicalIdentifierKey(item.identifier) });
        const tags = record ? features.tags(record, true) : [];
        return token.tags[token.tagMode === 'all' ? 'every' : 'some'](tag => tags.some(value => value.id === tag));
      });
      for (const item of token.items) {
        const { identifier } = item;
        const key = canonicalIdentifierKey(identifier);
        let record = identifier.scheme === "local" ? index.byId.get(identifier.value) : index.byIdentifier.get(key);
        if (!record && structured) throw new Error(`Unknown citation record ${identifier.value}.`);
        if (!record) {
          if (!missing.has(key)) {
            const base = localRecordId("missing", key);
            let id = base;
            let collision = 0;
            while (index.byId.has(id) || [...missing.values()].some(candidate => candidate.id === id)) id = `${base}-${++collision}`;
            missing.set(key, normalizeRecord({
              id, original: item.unresolvedText || key, state: "unresolved", ...(item.unresolvedText && {unresolvedText:item.unresolvedText}),
              identifiers: [identifier], note: "No matching record."
            }));
          }
          record = missing.get(key);
        }
        if(item.time&&record.state!=='unresolved'&&!['motion_picture','song'].includes(record.type))throw new TypeError('Use time: only with a video or audio source.');
        if (record.state === "unresolved" || provisionalCue(record,item) || record.state!=='resolved' && (item.unresolvedText || record.unresolvedText)) diagnostics.push({ state: "unresolved", code: provisionalCue(record,item) || item.unresolvedText || record.unresolvedText ? 'citation-unresolved-placeholder' : 'citation-unresolved', identifier: key, ...(provisionalCue(record,item) || item.unresolvedText || record.unresolvedText ? {recordId:record.id,original:provisionalCue(record,item) || item.unresolvedText || record.unresolvedText} : {}) });
        if(formatter===undefined&&(record.editors?.length||record.translators?.length)&&!['apa','chicago-author-date'].includes(citationStyle)&&!used.has(record.id))diagnostics.push({state:'review',code:'citation-creator-role-style-review-required',recordId:record.id,citationStyle});
        if(formatter===undefined&&['personal_communication','motion_picture','song'].includes(record.type)&&!used.has(record.id))diagnostics.push({state:'review',code:'citation-source-formatting-review-required',recordId:record.id,type:record.type,citationStyle});
        if (!used.has(record.id)) used.set(record.id, { record, occurrences: [], suffix: "" });
        const entry = used.get(record.id);
        item.entry = entry;
        item.scope = scope;
        const local = references !== "isolated" && !item.isolated && token.type !== "list";
        const occurrences = local ? includeInNotes(entry, scope) : null;
        if (local && !entry.number) entry.number = nextReferenceNumber++;
        if (token.type === "citation") {
          const occurrence = structured ? `${structuredPrefix}-occurrence-${item.occurrenceId}`
            : local ? `${namespace}-cite-${record.id}-${entry.occurrences.length + 1}` : null;
          const context = item.context || occurrenceContext(block, indexInBlock, item, record, messages);
          const detail = { id: occurrence, context, label: item.label };
          if (occurrence) entry.occurrences.push(detail);
          occurrences?.push(detail);
          item.occurrence = occurrence;
        }
      }
    }
  }

  const entries = [...used.values()];
  const formatted=formatter===undefined?null:prepareFormattedDocument(formatter,blocks,entries,{citationStyle,suffixScope,reprintYear});
  if(formatted)diagnostics.push(...formatted.diagnostics.map(value=>({state:'review',...value})));
  const referenceOrder = ({ record: a }, { record: b }) =>
    (a.state === "unresolved") - (b.state === "unresolved") ||
    compare(sortName(a), sortName(b)) ||
    bibliographyYear(a, citationStyle) - bibliographyYear(b, citationStyle) ||
    compare(titleFor(a), titleFor(b)) || compare(a.id, b.id);
  if(formatted)entries.sort((a,b)=>(formatted.order.get(a.record.id)??Infinity)-(formatted.order.get(b.record.id)??Infinity));
  else if (citationStyle !== "vancouver") entries.sort(referenceOrder);
  const cacheWideSuffixes = suffixScope === "cache" && !["mla", "vancouver"].includes(citationStyle);
  const numbering = cacheWideSuffixes
    ? [...index.byId.values()].map(record => used.get(record.id) || { record, suffix: "" }).sort(referenceOrder)
    : entries;
  const pageReferences = new Set();
  if (cacheWideSuffixes) {
    for (const local of localEntries.values()) {
      for (const id of local.keys()) pageReferences.add(id);
    }
  }
  const shared = new Map();
  if (citationStyle === "chicago-author-date") {
    const surnames = new Map();
    for (const { record } of numbering) {
      if (record.inlineAuthor || record.type === "legislation" || record.state === "unresolved") continue;
      const byline = citationAuthors(record).slice(0, citationAuthors(record).length > 2 ? 1 : 2);
      const bylineKey = JSON.stringify(byline.map(identity));
      for (const author of byline) {
        if (!author.family || !author.given) continue;
        const key = nameKey(author.family);
        if (!surnames.has(key)) surnames.set(key, { people: new Set(), bylines: new Set() });
        const entry = surnames.get(key);
        entry.people.add(identity(author));
        entry.bylines.add(bylineKey);
      }
    }
    for (const [surname, { people, bylines }] of surnames) {
      if (people.size > 1 && bylines.size > 1) shared.set(surname, people);
    }
  }
  const groups = new Map();
  for (const entry of entries) entry.number ??= nextReferenceNumber++;
  for (const entry of numbering) {
    const { record } = entry;
    if (record.state === "unresolved") continue;
    // The rendered author-year must also distinguish two different lists shortened to "et al."
    const label = styleAuthor(record, citationStyle, false, shared);
    if (citationStyle === "chicago-author-date") entry.chicagoAuthor = label;
    const key = JSON.stringify([label.normalize("NFKC").toLowerCase(), citationStyle === "mla" ? null : citationYear(record, "", citationStyle, false, reprintYear)]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    if (citationStyle === "mla") {
      const titleCounts = new Map();
      const fullCounts = new Map();
      for (const { record } of group) {
        const short = shortTitle(record).toLowerCase();
        const full = titleFor(record).toLowerCase();
        titleCounts.set(short, (titleCounts.get(short) || 0) + 1);
        fullCounts.set(full, (fullCounts.get(full) || 0) + 1);
      }
      for (const entry of group) {
        const { record } = entry;
        const full = titleFor(record);
        const short = shortTitle(record);
        if (citationAuthors(record).length) entry.titleLabel = titleCounts.get(short.toLowerCase()) > 1 ? full : short;
        if (fullCounts.get(full.toLowerCase()) < 2) continue;
        const identifier = record.identifiers.find(item => ["isbn", "doi"].includes(item.scheme)) || record.identifiers[0];
        if (identifier) {
          entry.titleLabel = `${full}, ${identifier.scheme.toUpperCase()} ${identifier.value}`;
        } else if (entry.occurrences.some(occurrence => !occurrence.label)) {
          diagnostics.push({ state: "ambiguous-citation", record: record.id, message: "Supply a label to distinguish works with identical titles." });
        }
      }
    } else if (citationStyle !== "vancouver") {
      group.forEach((entry, index) => { entry.suffix = suffixAt(index); });
      if (cacheWideSuffixes) {
        const ids = group.map(({ record }) => record.id);
        const records = ids.filter(id => pageReferences.has(id));
        const missingRecords = ids.filter(id => !pageReferences.has(id));
        if (records.length && missingRecords.length) {
          diagnostics.push({
            state: "cache-suffix-missing-companions", records, missingRecords,
            message: 'Cache-wide year letters refer to works outside this page’s endnotes. For an independent bibliography, use suffixScope: "fragment".'
          });
        }
      }
    }
  }

  const scopeName = scope => scope === 0 ? namespace : `${namespace}-scope-${scope + 1}`;
  const noteID = (record, scope) => `${structured ? structuredPrefix : scopeName(scope)}-note-${record.id}`;
  const bibliography = ({ record, suffix }) => formatted?(formatted.bibliography.get(record.id)||formatted.previews.get(record.id)):bibliographyParts(record, suffix, citationStyle);
  let nextTagIcon = 0;
  const tagsHTML = tags => tags.length ? `<span ${part("tags")}>${tags.map(tag => {
    const mask = `${namespace}_tag-mask-${++nextTagIcon}`;
    const icon = tag.icon ? `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><mask id="${mask}" mask-type="alpha"><image href="${escapeHTML(tag.icon)}" width="24" height="24"/></mask></defs><rect width="24" height="24" fill="currentColor" mask="url(#${mask})"/></svg>` : "";
    return `<span ${part("tag")} data-ci-tag="${escapeHTML(tag.id)}">${icon}<span>${escapeHTML(tag.label)}</span></span>`;
  }).join("")}</span>` : "";
  const siteLinks = recordId => {
    const groups = groupSiteOccurrences(features.occurrences(recordId));
    if (!groups.length) return "";
    return `<div ${part("site-returns")}>${['cited', 'listed'].map(kind => {
      const selected = groups.filter(group => group.kind === kind);
      return selected.length ? `<div><span>${escapeHTML(messages.text(kind === 'listed' ? 'ui.listedIn' : 'ui.citedIn'))}: </span>${selected.map(group =>
        `<span>${escapeHTML(group.label)} (${group.entries.map((item, index) =>
          `<a href="${escapeHTML(item.href)}" aria-label="${escapeHTML(siteReturnLabel(group, item, index, messages))}" title="${escapeHTML(item.context || group.label)}">${occurrenceLetter(index)}</a>`).join(", ")})</span>`).join(" · ")}</div>` : '';
    }).join('')}</div>`;
  };
  const citationDescriptions = blocks.flatMap(block => block.filter(token => token.type === "citation").map(token => ({
    ...(formatted&&{text:token.formatted.text}),
    items: token.items.map(item => ({
      recordId: item.entry.record.id, identifier: canonicalIdentifierKey(item.identifier),
      ...(item.time&&{time:{startSeconds:item.time.startSeconds,...(item.time.endSeconds!==undefined&&{endSeconds:item.time.endSeconds})}}),
      state: item.entry.record.state!=='resolved' && (provisionalCue(item.entry.record,item) || item.unresolvedText || item.entry.record.unresolvedText)?'unresolved':item.entry.record.state,
      text: formatted ? formatted.previews.get(item.entry.record.id).map(part=>part.text).join('') : provisionalCue(item.entry.record,item) ? inlineText(item.entry,item,citationStyle,reprintYear,messages) : item.entry.record.state!=='resolved' && (item.unresolvedText || item.entry.record.unresolvedText) ? item.unresolvedText || item.entry.record.unresolvedText : inlineText(item.entry, { form: "parenthetical" }, citationStyle, reprintYear, messages).replace(/\s+/g, ' ').trim(),
      anchorId: item.occurrence, context: item.entry.occurrences.find(value => value.id === item.occurrence)?.context || ""
    }))
  })));
  if (structured) {
    const occurrences = blocks.map(([token]) => {
      const [item]=token.items;
      const label = formatted ? token.formatted.text : inlineText(item.entry, item, citationStyle, reprintYear, messages);
      const parenthetical = !item.label && (citationStyle === "vancouver" || parentheticalForms.has(item.form));
      return {
        occurrenceId: item.occurrenceId,
        anchorId: item.occurrence,
        recordId: item.entry.record.id,
        ...(item.time&&{time:{startSeconds:item.time.startSeconds,...(item.time.endSeconds!==undefined&&{endSeconds:item.time.endSeconds})}}),
        tags: features.tags(item.entry.record), siteOccurrences: features.occurrences(item.entry.record.id),
        endnoteId: formatted&&!formatted.hasNote(item.entry.record.id)?null:noteID(item.entry.record, 0),
        label: !formatted&&parenthetical ? `(${label})` : label,
        bibliographyParts: bibliography(item.entry)
      };
    });
    const endnotes = entries.filter(entry=>!formatted||formatted.hasNote(entry.record.id)).map(entry => ({
      id: noteID(entry.record, 0),
      recordId: entry.record.id,
      state: entry.record.state,
      integrity: entry.record.integrity,
      parts: bibliography(entry),
      destinations: destinationEntries(entry.record),
      tags: features.tags(entry.record), siteOccurrences: features.occurrences(entry.record.id),
      backlinks: entry.occurrences.map(({ id, context }) => ({ href: `#${id}`, context }))
    }));
    return { schema: "citation-inator.occurrence-plan.v1", occurrences, endnotes, diagnostics };
  }
  const trigger = (item, label, inspectLabel, labelParts) => {
    const { record } = item.entry;
    const parts = bibliography(item.entry);
    const text = parts.map(part => part.text).join("");
    const formatting = parts.some(part => part.emphasis || part.href || part.strong) ? ` data-ci-bibliography-parts="${escapeHTML(JSON.stringify(parts))}"` : "";
    const tags = features.tags(record, item.list);
    const visibleTags = !inspectLabel && inlineTags === 'marker' ? features.tags({ ...record, tags: item.markerTags || [] }) : tags;
    const usage = features.occurrences(record.id);
    const metadata = (tags.length ? ` data-ci-tags="${escapeHTML(JSON.stringify(tags))}"` : "") +
      (usage.length ? ` data-ci-site-occurrences="${escapeHTML(JSON.stringify(usage))}"` : "") +
      (siteOrigin ? ` data-ci-site-origin="${escapeHTML(siteOrigin)}"` : "");
    const fallback = isolatedHref && safeFallback(isolatedHref.replaceAll("{id}", encodeURIComponent(record.id))) ||
      record.identifiers.map(identifierURL).find(Boolean) || record.locations[0]?.url;
    const href = item.occurrence&&(!formatted||formatted.hasNote(record.id)) ? "#" + noteID(record, item.scope) : fallback;
    const placeholder=record.state!=='resolved' && Boolean(provisionalCue(record,item) || item.unresolvedText || record.unresolvedText);
    const timeAttribute=item.time?` data-ci-time="${escapeHTML(JSON.stringify({startSeconds:item.time.startSeconds,...(item.time.endSeconds!==undefined&&{endSeconds:item.time.endSeconds})}))}"`:'';
    const unresolvedAttributes=placeholder?` data-ci-state="unresolved-placeholder" aria-description="${escapeHTML(messages.text('ui.unresolvedBadge'))}"`:'';
    return `<a ${part("cite")}${unresolvedAttributes}${timeAttribute}${item.occurrence ? ` id="${item.occurrence}"` : ""}${href ? ` href="${escapeHTML(href)}"` : ""} data-ci-record="${record.id}"${inspectLabel ? ` data-ci-inspect-label="${escapeHTML(inspectLabel)}" aria-label="${escapeHTML(inspectLabel)}"` : ""} data-ci-bibliography="${escapeHTML(text)}"${formatting}${metadata} dir="auto">${labelParts?labelParts.map(({href,...part})=>renderBibliographyPart(part)).join(''):escapeHTML(label)}</a>${inlineTags && !inspectLabel ? tagsHTML(visibleTags) : ""}`;
  };

  function titleOffset(parts, record, suffix) {
    const title = record.apaTitle && citationStyle === "apa" ? record.apaTitle : titleFor(record);
    let offset = 0;
    for(const p of parts){if(p.titleField==='title'){const marked=parts.filter(p=>p.titleField==='title');return {start:offset,length:marked.reduce((n,p)=>n+p.text.length,0)};}offset+=p.text.length;}
    offset=0;
    const generatedDefault = citationStyle === "default" && !record.citationParts?.length && !["artwork", "image", "webpage"].includes(record.type);
    for (const [index, part] of parts.entries()) {
      const plain = part.text.trim().replace(/^[“‘]/, "").replace(/[”’]$/, "");
      if (!generatedDefault && !(citationAuthors(record).length && index === 0) && (plain === title || plain === title + ".")) {
        return { start: offset + part.text.indexOf(title), length: title.length };
      }
      offset += part.text.length;
    }
    const text = parts.map(part => part.text).join("");
    const year = String(yearFor(record)) + suffixFor(yearFor(record), suffix, citationStyle);
    const afterYear = citationAuthors(record).length ? text.indexOf(`(${year}). `) : -1;
    const start = text.indexOf(title, afterYear < 0 ? 0 : afterYear + year.length + 4);
    return start >= 0 && (afterYear >= 0 || !citationAuthors(record).length || text.indexOf(title, start + title.length) < 0)
      ? { start, length: title.length } : null;
  }

  let nextInspectMask = 0;

  function referencesHTML(items, scope, list = false, marker = {}) {
    if(formatted){items=items.filter(item=>formatted.hasNote(item.entry.record.id));if(!items.length)return list?`<section ${part("reading-list")} aria-label="${escapeHTML(messages.text("ui.readingList"))}"><p>${escapeHTML(messages.text("ui.noBibliography"))}</p></section>`:"";}
    const local = localEntries.get(scope);
    if (!items.length) return list ? `<section ${part("reading-list")} aria-label="${escapeHTML(messages.text('ui.readingList'))}"><p>${escapeHTML(messages.text('ui.noTags'))}</p></section>` : "";
    const heading = `${scopeName(scope)}-endnotes`;
    const rows = items.map(item => {
      const { record } = item.entry;
      const formatted = bibliography(item.entry);
      const text = formatted.map(value => renderBibliographyPart(value)).join("");
      const title = titleOffset(formatted, record, item.entry.suffix);
      const titleAttributes = title ? ` data-ci-title-start="${title.start}" data-ci-title-length="${title.length}"` : "";
      const status = [record.state === "unresolved" || provisionalCue(record,item) || record.state!=='resolved' && record.unresolvedText ? messages.text("ui.unresolvedBadge") : "", record.integrity?.state].filter(Boolean).join(" · ");
      const links = destinations(record, part, messages);
      const backlinks = (local?.get(record.id) || []).map(({ id, context }, index) => {
        const letter = suffixAt(index);
        const label = messages.text('ui.return',{context,letter});
        return iconLink(part, `#${id}`, label, "back", label, "", letter);
      }).join("");
      let inspect = list || inspectAppearance === "icon" || inspectPlacement === "before"
        ? trigger({ ...item, list }, messages.text('ui.inspect'), messages.text('ui.inspectReference',{title:titleFor(record)})) : "";
      if (inspect && inspectAppearance === "icon") {
        let icon = iconMarkup("book");
        if (inspectIcon) {
          const url = escapeHTML(inspectIcon);
          const id = `${namespace}_inspect-mask-${++nextInspectMask}`;
          icon = inspectIconMode === "mask"
            ? `<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" focusable="false"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24" mask-type="alpha"><image href="${url}" width="24" height="24" preserveAspectRatio="xMidYMid meet"/></mask></defs><rect width="24" height="24" fill="currentColor" mask="url(#${id})"/></svg>`
            : `<img src="${url}" alt="" width="19" height="19">`;
        }
        inspect = inspect.replace(">" + escapeHTML(messages.text("ui.inspect")) + "</a>", ` data-ci-inspect-icon>${icon}</a>`);
      }
      const leading = inspectPlacement === "before" ? inspect : "";
      const trailing = inspectPlacement === "after" ? inspect : "";
      const backlinkSeparator = trailing || links ? `<span aria-hidden="true" ${part("backlink-separator")}>·</span>` : "";
      const controls = list ? trailing + links
        : trailing + links + (backlinks ? `<span ${part("backlinks")}>${backlinkSeparator}${backlinks}</span>` : "");
      const annotation = list && record.listAnnotationParts?.length
        ? `<p ${part("list-annotation")}>${record.listAnnotationParts.map(value => renderBibliographyPart(value)).join("")}</p>` : "";
      const attrs = list ? ` data-ci-list-record="${record.id}"` : ` id="${noteID(record, scope)}" tabindex="-1"${citationStyle === "vancouver" && scoped ? ` value="${item.entry.number}"` : ""}`;
      const actions = controls ? `<div ${part("note-actions")} data-ci-note-record="${record.id}">${controls}</div>` : "";
      const tags = features.tags(record, list);
      const prefixValue = referenceItemPrefix?.(structuredClone({ record, tags, namespace, number:item.entry.number, kind:list ? 'reading-list' : 'endnote' }));
      if (prefixValue !== undefined && prefixValue !== null && typeof prefixValue !== 'string') throw new TypeError('referenceItemPrefix must return text, null or undefined.');
      const prefix = prefixValue ? `<span ${part('reference-prefix')}>${escapeHTML(prefixValue)}</span>` : '';
      return `<li${attrs} data-ci-reference-record="${record.id}" data-ci-tags="${escapeHTML(JSON.stringify(tags.map(tag => tag.id)))}">${prefix}${leading}<span dir="auto"${titleAttributes}>${text}</span>${status ? ` <strong ${part("note-status")}>${escapeHTML(status)}</strong>` : ""}${tagsHTML(tags)}${actions}${annotation}${siteLinks(record.id)}</li>`;
    }).join("\n");
    const showFilters=marker.filters ?? listFilters;
    const filterLimits=marker.filters===true?{minItems:0,minTags:1}:filterThresholds;
    if (list && !showFilters) return `<ol ${part("reference-list")}>${rows}</ol>`;
    const level = marker.level ?? 2;
    const label = list ? `aria-label="${escapeHTML(messages.text('ui.readingList'))}"` : marker.heading === null ? `aria-label="${escapeHTML(endnotesHeading)}"` : `aria-labelledby="${heading}"`;
    const title = list || marker.heading === null ? "" : `<h${level} id="${heading}">${escapeHTML(marker.heading ?? endnotesHeading)}</h${level}>`;
    const filterTags = [...new Map(items.flatMap(item => features.tags(item.entry.record, true)).map(tag => [tag.id, tag])).values()];
    const filters = list && showFilters && items.length >= filterLimits.minItems && filterTags.length >= Math.max(1, filterLimits.minTags)
      ? `<fieldset ${part("tag-filters")} data-ci-tag-filters hidden><legend>${escapeHTML(messages.text('ui.filterLegend'))}</legend>${filterTags.map(tag => `<label><input type="checkbox" value="${escapeHTML(tag.id)}" data-ci-tag-filter> ${escapeHTML(tag.label)}</label>`).join(" ")}<p data-ci-list-count role="status" aria-live="polite"></p></fieldset>` : "";
    return `<section ${part(list ? 'reading-list' : 'endnotes')}${list ? ' data-ci-reading-list' : ''} ${label}>${title}${filters}<ol${list ? ' ' + part('reference-list') : ''}>${rows}</ol>${filters ? `<p data-ci-list-empty hidden>${escapeHTML(messages.text('ui.noTags'))}</p>` : ''}</section>`;

  }
  const scopeItems = scope => {
    const items = entries.filter(entry => localEntries.get(scope)?.has(entry.record.id));
    if (citationStyle === "vancouver") items.sort((a, b) => a.number - b.number);
    return items.map(entry => ({ entry }));
  };

  let emittedNotes = false;
  const annotations = new Set();
  const html = blocks.map(tokens => {
    const meaningful = tokens.filter(token => token.type !== "text" || token.text.trim());
    const marker = markerFor(tokens);
    if (marker && references === "isolated") return "";
    if (marker && (scoped || !emittedNotes)) {
      emittedNotes = true;
      return referencesHTML(scopeItems(marker.scope ?? 0), marker.scope ?? 0, false, marker);
    }
    if(marker&&!scoped&&emittedNotes){diagnostics.push({state:'duplicate-endnotes',code:'citation-duplicate-endnotes',source:readerMarker(marker.raw),message:'Only one full endnote list is needed. Use scope:since-last for separate section lists.'});return ''; }
    if (meaningful.length === 1 && meaningful[0].type === "list") {
      const token = meaningful[0];
      const items = [...token.items];
      if (token.sort) items.sort(({ entry: a }, { entry: b }) => {
        const byAuthor = compare(sortName(a.record), sortName(b.record));
        const byYear = bibliographyYear(a.record, citationStyle) - bibliographyYear(b.record, citationStyle);
        return (token.sort === "author" ? byAuthor || byYear : byYear || byAuthor) || compare(titleFor(a.record), titleFor(b.record));
      });
      return referencesHTML(items, 0, true, token);
    }
    const content = tokens.map(token => {
      if (token.type === "text") return escapeHTML(token.malformed||token.misplaced?readerMarker(token.text):token.text);
      if (token.type === "markup") return token.text;
      if (token.type === "nocite" || token.type === 'tags') return "";
      if (token.type === "endnotes" || token.type === "list") {
        diagnostics.push({ state: "misplaced-directive", source: readerMarker(token.raw) });
        return escapeHTML(readerMarker(token.raw));
      }
      if (token.type === "annotation") {
        if (references === "isolated") return escapeHTML(messages.text("ui."+token.name));
        annotations.add(token.name);
        return `<a ${part("cite annotation")} href="#${namespace}-${token.name}" data-ci-panel="${token.name}">${escapeHTML(messages.text("ui."+token.name))}</a>`;
      }
      if(formatted){
        if(token.items.length===1)return trigger(token.items[0],token.formatted.text,undefined,token.formatted.parts);
        const controls=token.items.map(item=>{
          const label=messages.text('ui.inspectReference',{title:item.entry.record.title||formatted.previews.get(item.entry.record.id).map(part=>part.text).join('')});
          const preview=formatted.previews.get(item.entry.record.id);
          const control=trigger(item,preview.map(part=>part.text).join(''),label,preview);
          const tags=inlineTags?tagsHTML(features.tags(inlineTags==='marker'?{...item.entry.record,tags:item.markerTags||[]}:item.entry.record)):'';
          return control+tags;
        }).join(' ');
        return `<span ${part("cluster")}>${token.formatted.parts.map(value=>renderBibliographyPart(value)).join('')}</span> <span ${part('cluster-inspections')} role="group" aria-label="${escapeHTML(messages.text('ui.inspectSources'))}"><span>${escapeHTML(messages.text('ui.inspectSources'))}:</span> ${controls}</span>`;
      }
      let previous;
      const citations = token.items.map(item => {
        const collapsible = current => current.entry.record.state !== "unresolved" && !current.label && !current.prefix && !current.locator;
        const sameAuthor = previous && item.form === "parenthetical" && previous.form === "parenthetical" &&
          item.entry.record.authors.length && JSON.stringify(item.entry.record.authors.map(identity)) === JSON.stringify(previous.entry.record.authors.map(identity)) &&
          item.entry.chicagoAuthor === previous.entry.chicagoAuthor;
        const joined = citationStyle === "chicago-author-date" && previous && collapsible(item) && collapsible(previous) &&
          (sameAuthor || item.form === "suppress-author" && previous.form === "suppress-author");
        const label = inlineText(item.entry, joined ? { ...item, form: "suppress-author" } : item, citationStyle, reprintYear, messages);
        const separator = !previous ? "" : joined || citationStyle === "vancouver" ? ", " : "; ";
        previous = item;
        return separator + trigger(item, label);
      }).join("");
      const { label, form } = token.items[0];
      const verbatimPlaceholder=token.items.length===1 && !provisionalCue(token.items[0].entry.record,token.items[0]) && token.items[0].entry.record.state!=='resolved' && (token.items[0].unresolvedText || token.items[0].entry.record.unresolvedText);
      const parenthetical = !verbatimPlaceholder && (token.items.length > 1 && form !== "narrative" || !label && (citationStyle === "vancouver" || parentheticalForms.has(form)));
      return parenthetical ? `<span ${part("cluster")}>(${citations})</span>` : citations;
    }).join("");
    return markup || !content.trim() ? content : `<p>${content}</p>`;
  }).join(markup ? "" : "\n");
  const records = entries.map(({ record }) => record);
  const supplementary = [...annotations].map(name => annotationContent(name, namespace, records, part, messages));
  if ((scoped || !emittedNotes) && localEntries.get(scope)?.size) supplementary.unshift(referencesHTML(scopeItems(scope), scope));
  return {
    html: [html, ...supplementary].join("\n") + closingMarkup,
    cache: { schema: cache.schema, records },
    citationDescriptions,
    occurrences: [...citationDescriptions.flatMap(marker => marker.items.filter(item => item.anchorId)),
      ...blocks.flatMap(block => block.filter(token => token.type === 'nocite').flatMap(token => token.items
        .filter(item => references !== 'isolated' && (!formatted||formatted.hasNote(item.entry.record.id)) && localEntries.get(item.scope)?.has(item.entry.record.id))
        .map(item => ({ recordId: item.entry.record.id, anchorId: noteID(item.entry.record, item.scope), kind: 'listed', context: endnotesHeading }))))],
    diagnostics
  };
}
