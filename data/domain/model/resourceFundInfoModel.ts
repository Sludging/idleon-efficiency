import { ResourceFundTabInfoModel } from './resourceFundTabInfoModel';

export interface ResourceFundInfoModel {
    tabs: ResourceFundTabInfoModel[],
    costTiers: number[]
}
