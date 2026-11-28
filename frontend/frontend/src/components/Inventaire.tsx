import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useConfirm } from '../hooks/useConfirm';
import { useSudo } from '../hooks/useSudo';
import SudoValidationModal from './common/SudoValidationModal';

import { useInventaireList } from '../hooks/inventaire/useInventaireList';
import { useInventaireEditor } from '../hooks/inventaire/useInventaireEditor';
import { useInventaireMerge } from '../hooks/inventaire/useInventaireMerge';

import { InventaireList } from './inventaire/editor/InventaireList';
import { InventaireEditor } from './inventaire/editor/InventaireEditor';
import { InventaireMergeModal } from './inventaire/modals/InventaireMergeModal';
import InventaireCreateModal from './inventaire/modals/InventaireCreateModal';
import { InventaireAudit } from './inventaire/audit/InventaireAudit';

export default function InventaireComponent() {
    const { t } = useTranslation(['stock', 'common']);

    const [viewMode, setViewMode] = useState<'LIST' | 'CREATE' | 'EDIT' | 'AUDIT'>('LIST');
    const [showCreateModal, setShowCreateModal] = useState(false);

    const { sudoState, requireSudo, closeSudo } = useSudo();
    const confirm = useConfirm();
    
    const listLogic = useInventaireList();
    const editorLogic = useInventaireEditor(listLogic.fetchInventaires, setViewMode, requireSudo, confirm);

    // Initial load
    useEffect(() => {
        listLogic.fetchInventaires();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleConfirmCreate = async (options: {
        action: 'VERIFY' | 'ENTRY';
        stockType: 'GLOBAL' | 'RAYON' | 'RESERVE';
        rayonId?: number;
        groupeId?: number;
        formeId?: number;
    }) => {
        const newInv = await editorLogic.handleCreateWithOptions(options);
        if (newInv) {
            setShowCreateModal(false);
            // viewMode is already set to 'CREATE' inside handleCreateWithOptions
        }
    };

    const mergeLogic = useInventaireMerge({
        viewMode: viewMode,
        selectedInventaireIds: listLogic.selectedInventaireIds,
        inventaires: listLogic.inventaires,
        setSelectedInventaireIds: listLogic.setSelectedInventaireIds,
        setInventaires: listLogic.setInventaires,
        setTotalCount: listLogic.setTotalCount,
        fetchInventaires: listLogic.fetchInventaires,
        activeInventaire: editorLogic.activeInventaire,
        handleEdit: editorLogic.handleEdit,
        confirm
    });

    return (
        <div className="h-full min-h-0 bg-slate-50 p-2 lg:p-3 space-y-2 font-sans overflow-hidden flex flex-col">
            {viewMode === 'LIST' ? (
                <InventaireList 
                    listLogic={listLogic}
                    editorLogic={editorLogic}
                    onEdit={editorLogic.handleEdit}
                    onCreate={() => setShowCreateModal(true)}
                    onOpenMergeModal={() => mergeLogic.setShowMergeModal(true)}
                    canMerge={mergeLogic.canMergeSelectedInventaires()}
                    onOpenAudit={() => setViewMode('AUDIT')}
                />
            ) : viewMode === 'AUDIT' ? (
                <InventaireAudit onBack={() => setViewMode('LIST')} />
            ) : (
                <InventaireEditor 
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                    activeInventaire={editorLogic.activeInventaire}
                    editorLogic={editorLogic}
                />
            )}
            
            <InventaireMergeModal 
                showMergeModal={mergeLogic.showMergeModal}
                setShowMergeModal={mergeLogic.setShowMergeModal}
                viewMode={viewMode}
                selectedMergeSource={mergeLogic.selectedMergeSource}
                setSelectedMergeSource={mergeLogic.setSelectedMergeSource}
                mergeCandidates={mergeLogic.mergeCandidates}
                loadingMergeCandidates={mergeLogic.loadingMergeCandidates}
                merging={mergeLogic.merging}
                handleMerge={mergeLogic.handleMerge}
                selectedInventaireIds={listLogic.selectedInventaireIds}
                inventaires={listLogic.inventaires}
            />

            <InventaireCreateModal 
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onConfirm={handleConfirmCreate}
                isSaving={editorLogic.saving}
            />

            {sudoState.isOpen && <SudoValidationModal
                isOpen={sudoState.isOpen}
                onClose={closeSudo}
                onValidate={sudoState.onValidate}
                saving={sudoState.isValidating}
                title={sudoState.title || t('common:sudo.title')}
                message={sudoState.message || t('common:sudo.message')}
            />}
        </div>
    );
}
