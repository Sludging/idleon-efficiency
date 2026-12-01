"use client"

import { DocumentText } from "grommet-icons";

const PrivacyIcon = ({ fill = "#283F70", width }: { fill?: string; width: string; height?: string }) => {
    return (
        <DocumentText size={width} color={fill} />
    );
};

export default PrivacyIcon;
