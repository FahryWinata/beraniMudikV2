import QuotaManager from '@/app/admin/components/QuotaManager';
import ArmadaManager from '@/app/admin/components/ArmadaManager';
import { getArmadasAdmin } from '@/actions/armada';
import { getEventsAdmin } from '@/actions/quota';

import React from 'react';
import TransportGroupManager from '../components/TransportGroupManager';


export default function ArmadaPage() {
    return <TransportGroupManager />;
}
