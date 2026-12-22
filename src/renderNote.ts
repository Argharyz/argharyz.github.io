import {Marked} from 'marked';
import sanitize from 'dompurify';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './styles/reader.css';

export function renderNote(source:string){
  const md=new Marked({renderer:{html(){return ""}},extensions:[true,false].map(display=>({
    name:display?'displayFormula':'formula',level:display?'block' as const:'inline' as const,
    start(src:string){return src.indexOf(display?'$$':'$')},
    tokenizer(src:string){
      const found=(display?/^\$\$([\s\S]+?)\$\$[ \t]*\n?/:/^\$([^$\n]+)\$/).exec(src);
      if(found)return {type:display?'displayFormula':'formula',raw:found[0],text:found[1]};
    },
    renderer(token:{text:string}){
      return katex.renderToString(token.text,{displayMode:display,throwOnError:false,trust:false,maxSize:20,maxExpand:500});
    }
  }))});
  const content=document.createElement('div');
  content.className='prose';
  const html=md.parse(source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,''),{async:false});
  content.innerHTML=sanitize.sanitize(html,{FORBID_TAGS:['style','form','input','iframe','object','embed']});
  return content;
}
