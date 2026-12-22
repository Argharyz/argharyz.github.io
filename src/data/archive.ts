import {courses,disciplines} from './catalog';
export const navigation=[{name:'Home',href:'/'},{name:'Disciplines',href:'/disciplines/'}];
export const index=[...navigation,...disciplines,...courses.map(c=>({name:c.title+' · '+c.zh,href:c.href}))];
