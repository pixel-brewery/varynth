export interface IFigmaInspection {
  fileName: string;
  pageName: string;
  collections: {
    id: string;
    name: string;
    isExtension: boolean;
    modes: { id: string; name: string }[];
  }[];
  components: { id: string; name: string }[];
}
