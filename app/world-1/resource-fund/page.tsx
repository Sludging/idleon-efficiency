import { Box } from 'grommet';
import { Suspense } from 'react';
import { Metadata } from 'next';
import ResourceFundContent from './content';

export const metadata: Metadata = {
    title: 'Resource Fund',
};

export default function Page() {
    return (
        <Box>
            <Suspense><ResourceFundContent /></Suspense>
        </Box>
    );
}
