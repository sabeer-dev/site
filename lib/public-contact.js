function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function getPublicContactChannels(settings = {}) {
  const phone = clean(settings.contact_phone);
  const whatsapp = clean(settings.whatsapp_number);
  const whatsappDigits = whatsapp.replace(/\D/g, '');
  const email = clean(settings.contact_email);

  return [
    phone && {
      icon: 'phone',
      label: 'Phone',
      value: phone,
      href: `tel:${phone.replace(/[^\d+]/g, '')}`
    },
    whatsappDigits && {
      icon: 'headset',
      label: 'WhatsApp',
      value: whatsapp,
      href: `https://wa.me/${whatsappDigits}`
    },
    email && {
      icon: 'mail',
      label: 'Email',
      value: email,
      href: `mailto:${email}`
    }
  ].filter(Boolean);
}
