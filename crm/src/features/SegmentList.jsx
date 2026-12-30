import { Modal } from '../components/Ui';
import { RecordList } from '../components/RecordList';
import { customerById } from '../analytics/dashboardData';
import { Users } from 'lucide-react';
export function SegmentList({ selection, close }) {
  if (!selection) return null;
  const [title, records] = selection;
  return (
    <Modal open onClose={close} title={title}>
      <RecordList
        title={title}
        icon={Users}
        empty="Kayıt yok"
        searchLabel="Müşteri ara"
        columns={[
          { key: 'CustomerID', label: 'Numara' },
          { key: 'DisplayName', label: 'Müşteri' },
          { key: 'CustomerType', label: 'Tür' },
          { key: 'reason', label: 'Kapsam' },
        ]}
        rows={records.map((r) => ({ ...customerById.get(r.id), reason: r.reason ?? title }))}
        rowKey="CustomerID"
      />
    </Modal>
  );
}
