import {
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Video,
} from 'lucide-react';
import { CustomExternalIconKey } from '../types/medicalSchool';

interface CustomExternalIconProps {
  iconKey?: CustomExternalIconKey;
  className?: string;
}

export function CustomExternalIcon({
  iconKey = 'globe',
  className = 'w-4 h-4',
}: CustomExternalIconProps) {
  switch (iconKey) {
    case 'external_link':
      return <ExternalLink className={className} aria-hidden="true" />;
    case 'file_text':
      return <FileText className={className} aria-hidden="true" />;
    case 'image':
      return <ImageIcon className={className} aria-hidden="true" />;
    case 'video':
      return <Video className={className} aria-hidden="true" />;
    case 'book_open':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'calendar':
      return <CalendarDays className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'building':
      return <Building2 className={className} aria-hidden="true" />;
    case 'clipboard':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'globe':
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}
