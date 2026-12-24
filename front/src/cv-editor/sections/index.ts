import type { ComponentType } from 'react';
import { CertificationsSection } from './certifications-section';
import { ContactSection } from './contact-section';
import { CustomSections } from './custom-sections';
import { EducationSection } from './education-section';
import { ExperienceSection } from './experience-section';
import { LanguagesSection } from './languages-section';
import { ProjectsSection } from './projects-section';
import { SkillsSection } from './skills-section';
import { SummarySection } from './summary-section';

/** Las secciones que se editan, en el orden del papel. */
export const EDITOR_SECTIONS: ComponentType[] = [
  ContactSection,
  SummarySection,
  ExperienceSection,
  EducationSection,
  ProjectsSection,
  SkillsSection,
  LanguagesSection,
  CertificationsSection,
  CustomSections,
];
