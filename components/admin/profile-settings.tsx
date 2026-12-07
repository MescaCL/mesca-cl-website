'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImagePicker } from '@/components/admin/image-picker';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

interface ProfileForm {
  brand_name: string;
  full_name: string;
  headline: string;
  supporting_statement: string;
  short_bio: string;
  full_bio: string;
  email: string;
  phone_number: string;
  whatsapp_number: string;
  call_button_label: string;
  whatsapp_button_label: string;
  whatsapp_preset_message: string;
  location: string;
  call_button_visible: boolean;
  whatsapp_button_visible: boolean;
  profile_image_url: string | null;
  profile_image_alt: string | null;
  hero_eyebrow: string;
  hero_primary_cta_label: string;
  hero_primary_cta_url: string;
  hero_secondary_cta_label: string;
  hero_secondary_cta_url: string;
}

const EMPTY: ProfileForm = {
  brand_name: 'Mesca CL',
  full_name: '',
  headline: '',
  supporting_statement: '',
  short_bio: '',
  full_bio: '',
  email: '',
  phone_number: '',
  whatsapp_number: '',
  call_button_label: 'Call Mesca',
  whatsapp_button_label: 'Chat on WhatsApp',
  whatsapp_preset_message: '',
  location: '',
  call_button_visible: false,
  whatsapp_button_visible: false,
  profile_image_url: null,
  pro¶»§q«^