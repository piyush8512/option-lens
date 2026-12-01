import { SavedAnalysisPage } from '@/components/saved-analysis-page';

export default function AnalysisPage({ params }: { params: { id: string } }) {
  return <SavedAnalysisPage analysisId={params.id} />;
}
