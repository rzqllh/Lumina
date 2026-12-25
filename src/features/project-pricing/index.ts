// Project Pricing Feature — Public Exports
export type {
  ProjectService,
  AddServiceSnapshotInput,
  AddCustomLineInput,
  UpdateProjectServiceInput,
  ServicePickerItem,
  PackagePickerItem,
} from './types/project-pricing-types';
export { computeNetLineTotal, computeProjectValue } from './types/project-pricing-types';

export { projectServiceFormSchema } from './schemas/project-pricing.schema';
export type { ProjectServiceFormValues } from './schemas/project-pricing.schema';

export { useProjectServices } from './hooks/use-project-services';
export { useProjectServiceMutations } from './hooks/use-project-service-mutations';

export { ProjectPricingSection } from './components/ProjectPricingSection';
export { ProjectServiceRow } from './components/ProjectServiceRow';
export { PricingSummary } from './components/PricingSummary';
