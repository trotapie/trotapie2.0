export interface Option {value:string|number|null;label:string;}
export type RichTextToolbar = 'basic' | 'full';
export interface FieldDefinition {key:string;label:string;type?:'text'|'email'|'tel'|'number'|'url'|'textarea'|'rich-text'|'checkbox'|'select'|'multiselect';required?:boolean;min?:number;ref?:string;options?:Option[];placeholder?:string;hint?:string;richTextToolbar?:RichTextToolbar;imagePreview?:boolean;textPreview?:boolean;svgPreview?:boolean;selectionPreview?:{title:string;nameKey:string};only?:'create'|'edit';visibleWhen?:{key:string;value:string|number};}
export interface TableColumn {key:string;label:string;detailsKey?:string;truncate?:boolean;wrap?:boolean;}
export interface ResourceDefinition {kind:string;title:string;description:string;singular:string;icon:string;permission:string;fields:FieldDefinition[];columns:TableColumn[];visual?:boolean;}
