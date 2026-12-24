import type { ComponentType } from 'react';
import { ContactSection } from './contact-section';
import { ExperienceSection } from './experience-section';
import { SummarySection } from './summary-section';

/** Las secciones que se editan, en el orden del papel. Las que faltan siguen en el documento sin mostrarse. */
export const EDITOR_SECTIONS: ComponentType[] = [ContactSection, SummarySection, ExperienceSection];
