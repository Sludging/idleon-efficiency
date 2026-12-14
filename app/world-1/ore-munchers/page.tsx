import { Box } from 'grommet';
import { Suspense } from 'react';
import { Metadata } from 'next';
import OreMunchersContent from './content';

export const metadata: Metadata = {
    title: 'Ore Munchers',
};

export default function Page() {
    return (
        <Box>
            <Suspense><OreMunchersContent /></Suspense>
        </Box>
    );
}
