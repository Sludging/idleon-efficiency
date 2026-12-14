import { Box } from 'grommet';
import { Suspense } from 'react';
import { Metadata } from 'next';
import DailyGiftsContent from './content';

export const metadata: Metadata = {
    title: 'Daily Gifts & Plushies',
};

export default function Page() {
    return (
        <Box>
            <Suspense><DailyGiftsContent /></Suspense>
        </Box>
    );
}
