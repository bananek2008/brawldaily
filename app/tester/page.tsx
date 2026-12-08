import {TesterPanel} from '@/components/tester-panel'
import {PageHeader} from '@/components/ui-bits'
export const metadata={title:'Panel Testera',robots:{index:false}}
export default function Page(){return <><PageHeader title="Panel Testera" lead="Prywatne narzędzia testowe — zmiany dotyczą wyłącznie Twojego konta testowego."/><TesterPanel/></>}
