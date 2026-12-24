import { createBaseCv } from '@/base-cv/actions';
import { CreateBaseCvForm } from '@/base-cv/create-base-cv-form';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'Nuevo CV base · Apply Lane' };

export default function NewBaseCvPage() {
  return (
    <>
      <PageHeader title="Nuevo CV base" description="Uno por idioma o por perfil, por ejemplo backend y datos." />
      <CreateBaseCvForm action={createBaseCv} />
    </>
  );
}
