import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {DOCUMENT} from '@angular/common';
import type { EmpleadoFirma } from '../../../data/queries/cotizaciones.service';
import {Icon} from '../icon/icon';
import {qrDestination} from './gmail-signature';
import {signatureLogo} from './signature-designs';
import {signatureLinks} from '../social-links';

@Component({
  selector: 'tp-adviser-banner, app-banner',
  standalone: true,
  imports: [Icon],
  templateUrl: './banner.html',
  styleUrl: './banner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerComponent {
  empleado = input<EmpleadoFirma | null>(null);
  readonly logoUrl=new URL(signatureLogo,inject(DOCUMENT).baseURI).href;
  readonly socials = signatureLinks;
  readonly qrDestination = qrDestination;

  emailHref = computed(() => {
    const email = this.empleado()?.email?.trim();
    return email ? `mailto:${email}` : null;
  });

  whatsappHref = computed(() => {
    const telefono = this.empleado()?.telefono?.replace(/\D/g, '') ?? '';
    return telefono ? `https://wa.me/${telefono}` : null;
  });
}
