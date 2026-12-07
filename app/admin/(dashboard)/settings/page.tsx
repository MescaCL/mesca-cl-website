'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProfileSettings } from '@/components/admin/profile-settings';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { useCurrentHash } from '@/components/admin/use-current-hash';
import { Loader2, Save, Upload, X } from 'lucide-react';

type Section = 'site' | 'hero' | 'profile-image' | 'profile-details';

interface SiteSetting {
  key: string;
  value: string | null;
}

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

const EMPTY_PROFILE: ProfileForm = {
  brand_name: 'Mesca CL',
  full_name: '',
  headline: '',
  supporting_statement: '',
  short_bio: '',
  full_bio: '',
  email: '',
  phone_number: '',
  whatsapp_number: '',
  call_button_label: 'Call Me¶»§q«^