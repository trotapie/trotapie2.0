import {Component,input,computed} from '@angular/core';
import {CatalogIcon} from '../catalog-icon/catalog-icon';
@Component({selector:'tp-badge',imports:[CatalogIcon],templateUrl: './badge.html', styleUrl: './badge.scss'})
export class Badge {label=input('');icon=input('');tone=computed(()=>{const s=this.label().toLowerCase();return /cancel|elimin|inactiv/.test(s)?'danger':/pend|nuev/.test(s)?'warning':/cotiz|confirm|^activo/.test(s)?'success':'neutral';});}
