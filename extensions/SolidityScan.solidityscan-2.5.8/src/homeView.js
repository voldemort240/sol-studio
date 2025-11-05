import vscode from "vscode";
import axios from "axios";
import { v4 as uuid } from "uuid";
import * as path from "path";

function getEditorProvider() {
  const appName = vscode.env.appName;
  
  if (appName.includes('Cursor')) {
      return 'cursor';
  } else if (appName.includes('Windsurf')) {
      return 'windsurf';
  } else if (appName.includes('Visual Studio Code')) {
      return 'vscode';
  }
  
  return 'unknown';
}

export class HomeWebviewProvider {
  constructor(context, config) {
    this._onDidChangeWebviewView = new vscode.EventEmitter();
    this.onDidChangeWebviewView = this._onDidChangeWebviewView.event;

    this.context = context;
    this.config = config;
    this.panel = undefined;
    this.viewType = "initial";
    this.userDetails = null;
    this.scanButtonContent = "";
    this.scanDisabled = false;
    this.scanState = "initial";
    this.fileTreeOpend = false;
    this.fileTree = [];
    this.fileTreeScrollTop = 0;
    this.selectedPaths = [];
    this.userPlans = {
      trial: "Free Trial",
      pro: "Pro",
      ondemand: "On Demand",
      beginner: "Individual",
      custom: "Enterprise",
      expired: "Expired",
      individual: "Individual",
    };
    this.logoSvg = `<svg width="112" height="25" viewBox="0 0 112 25" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6.49737 5.29523V9.64245H8.23626V6.16467H11.714V4.42578H7.36682C7.13623 4.42578 6.91508 4.51738 6.75203 4.68044C6.58898 4.84349 6.49737 5.06463 6.49737 5.29523V5.29523ZM22.1474 9.64245V5.29523C22.1474 5.06463 22.0558 4.84349 21.8927 4.68044C21.7297 4.51738 21.5085 4.42578 21.2779 4.42578H16.9307V6.16467H20.4085V9.64245H22.1474ZM20.4085 18.3369H16.9307V20.0758H21.2779C21.5085 20.0758 21.7297 19.9842 21.8927 19.8211C22.0558 19.6581 22.1474 19.4369 22.1474 19.2063V14.8591H20.4085V18.3369ZM11.714 20.0758V18.3369H8.23626V14.8591H6.49737V19.2063C6.49737 19.4369 6.58898 19.6581 6.75203 19.8211C6.91508 19.9842 7.13623 20.0758 7.36682 20.0758H11.714ZM5.62793 11.3813H23.0168V13.1202H5.62793V11.3813Z" fill="url(#paint0_linear_4644_7099)"/>
    <path d="M33.6454 15.979C32.3487 15.979 31.3158 15.7018 30.5467 15.1473C29.7866 14.5839 29.3931 13.7791 29.3663 12.7328H31.754C31.8524 13.6449 32.4784 14.101 33.632 14.101C34.0613 14.101 34.4234 14.0205 34.7186 13.8596C35.0226 13.6896 35.1746 13.4348 35.1746 13.0949C35.1746 12.8624 35.0807 12.6702 34.8929 12.5181C34.7051 12.3572 34.5129 12.2454 34.3161 12.1828C34.1283 12.1202 33.7661 12.0218 33.2296 11.8877C33.2027 11.8787 33.1849 11.8742 33.1759 11.8742C33.167 11.8653 33.1536 11.8608 33.1357 11.8608C33.1178 11.8519 33.0999 11.8474 33.082 11.8474C32.6706 11.749 32.3308 11.6641 32.0625 11.5925C31.8032 11.5121 31.5036 11.3958 31.1638 11.2438C30.8329 11.0828 30.5691 10.9084 30.3723 10.7206C30.1756 10.5328 30.0057 10.2869 29.8626 9.98284C29.7284 9.66984 29.6614 9.32106 29.6614 8.93652C29.6614 7.95281 30.0101 7.21502 30.7077 6.72316C31.4142 6.23131 32.3353 5.98538 33.471 5.98538C34.5621 5.98538 35.4519 6.23578 36.1405 6.73658C36.838 7.23738 37.2091 7.97069 37.2539 8.93652H34.9332C34.8885 8.56986 34.732 8.28816 34.4637 8.09142C34.1954 7.88574 33.8377 7.78289 33.3905 7.78289C32.9792 7.78289 32.6438 7.86785 32.3845 8.03776C32.1341 8.19874 32.0089 8.41336 32.0089 8.68165C32.0089 8.98571 32.1609 9.20928 32.465 9.35236C32.769 9.48651 33.3414 9.64748 34.182 9.83528C34.7096 9.96048 35.1433 10.0857 35.4832 10.2109C35.823 10.3271 36.1673 10.497 36.5161 10.7206C36.8738 10.9442 37.1376 11.2348 37.3075 11.5925C37.4864 11.9413 37.5758 12.3616 37.5758 12.8535C37.5758 13.8283 37.2047 14.5929 36.4624 15.1473C35.7291 15.7018 34.7901 15.979 33.6454 15.979ZM40.7586 13.8461C41.009 14.2217 41.3668 14.4095 41.8318 14.4095C42.2968 14.4095 42.6545 14.2217 42.9049 13.8461C43.1643 13.4705 43.2939 12.9653 43.2939 12.3303C43.2939 11.6954 43.1643 11.1901 42.9049 10.8145C42.6545 10.43 42.2968 10.2377 41.8318 10.2377C41.3668 10.2377 41.009 10.4255 40.7586 10.8011C40.5082 11.1767 40.383 11.6864 40.383 12.3303C40.383 12.9653 40.5082 13.4705 40.7586 13.8461ZM44.4878 14.9327C43.8171 15.6213 42.9362 15.9656 41.8452 15.9656C40.7542 15.9656 39.8688 15.6213 39.1892 14.9327C38.5095 14.2441 38.1697 13.3766 38.1697 12.3303C38.1697 11.284 38.5095 10.4166 39.1892 9.72796C39.8688 9.03936 40.7542 8.69506 41.8452 8.69506C42.9362 8.69506 43.8171 9.03936 44.4878 9.72796C45.1675 10.4166 45.5073 11.284 45.5073 12.3303C45.5073 13.3766 45.1675 14.2441 44.4878 14.9327ZM46.2599 15.751V6.15976H48.4732V15.751H46.2599ZM49.5345 15.751V8.88286H51.721V15.751H49.5345ZM49.5345 7.93045V6.15976H51.721V7.93045H49.5345ZM55.4665 15.9656C54.5722 15.9656 53.8478 15.6392 53.2933 14.9864C52.7389 14.3335 52.4617 13.4437 52.4617 12.3169C52.4617 11.2438 52.7389 10.3718 53.2933 9.70113C53.8567 9.02148 54.5811 8.68165 55.4665 8.68165C56.2892 8.68165 56.9286 9.00806 57.3847 9.66089H57.4249V6.15976H59.6115V15.751H57.5188V14.8254H57.492C57.0449 15.5855 56.3697 15.9656 55.4665 15.9656ZM56.0299 14.2352C56.477 14.2352 56.8302 14.0608 57.0896 13.712C57.3489 13.3543 57.4786 12.8893 57.4786 12.3169C57.4786 11.7177 57.3579 11.2393 57.1164 10.8816C56.875 10.5149 56.5217 10.3316 56.0567 10.3316C55.6274 10.3316 55.2876 10.5105 55.0372 10.8682C54.7957 11.2259 54.675 11.6999 54.675 12.2901C54.675 12.8893 54.7957 13.3632 55.0372 13.712C55.2787 14.0608 55.6095 14.2352 56.0299 14.2352ZM60.6563 15.751V8.88286H62.8429V15.751H60.6563ZM60.6563 7.93045V6.15976H62.8429V7.93045H60.6563ZM66.6151 15.8315C65.9176 15.8315 65.3765 15.6928 64.992 15.4156C64.6164 15.1294 64.4286 14.6376 64.4286 13.94V10.2511H63.5164V8.88286H64.4286V6.70975H66.5614V8.88286H67.809V10.2511H66.5614V13.4705C66.5614 13.7209 66.624 13.8953 66.7492 13.9937C66.8834 14.0921 67.0757 14.1413 67.3261 14.1413C67.3976 14.1413 67.4915 14.1413 67.6078 14.1413C67.724 14.1323 67.7911 14.1278 67.809 14.1278V15.7241C67.5586 15.7957 67.1606 15.8315 66.6151 15.8315ZM69.0194 18.018V16.3144H69.7706C70.3698 16.3144 70.6694 16.0729 70.6694 15.59C70.6694 15.3575 70.5307 14.8835 70.2535 14.1681L68.228 8.88286H70.5352L71.4608 11.8072L71.8901 13.3901H71.9169C72.0421 12.7819 72.1762 12.2543 72.3193 11.8072L73.2181 8.88286H75.4046L73.0303 15.8449C72.753 16.6497 72.4222 17.2131 72.0376 17.5351C71.662 17.857 71.1299 18.018 70.4413 18.018H69.0194ZM79.8487 15.979C78.552 15.979 77.5191 15.7018 76.75 15.1473C75.9899 14.5839 75.5964 13.7791 75.5695 12.7328H77.9573C78.0557 13.6449 78.6817 14.101 79.8353 14.101C80.2645 14.101 80.6267 14.0205 80.9218 13.8596C81.2259 13.6896 81.3779 13.4348 81.3779 13.0949C81.3779 12.8624 81.284 12.6702 81.0962 12.5181C80.9084 12.3572 80.7162 12.2454 80.5194 12.1828C80.3316 12.1202 79.9694 12.0218 79.4329 11.8877C79.406 11.8787 79.3881 11.8742 79.3792 11.8742C79.3703 11.8653 79.3568 11.8608 79.339 11.8608C79.3211 11.8519 79.3032 11.8474 79.2853 11.8474C78.8739 11.749 78.5341 11.6641 78.2658 11.5925C78.0065 11.5121 77.7069 11.3958 77.3671 11.2438C77.0362 11.0828 76.7724 10.9084 76.5756 10.7206C76.3789 10.5328 76.209 10.2869 76.0659 9.98284C75.9317 9.66984 75.8647 9.32106 75.8647 8.93652C75.8647 7.95281 76.2134 7.21502 76.911 6.72316C77.6175 6.23131 78.5386 5.98538 79.6743 5.98538C80.7653 5.98538 81.6552 6.23578 82.3438 6.73658C83.0413 7.23738 83.4124 7.97069 83.4571 8.93652H81.1365C81.0918 8.56986 80.9353 8.28816 80.667 8.09142C80.3987 7.88574 80.041 7.78289 79.5938 7.78289C79.1825 7.78289 78.8471 7.86785 78.5878 8.03776C78.3374 8.19874 78.2122 8.41336 78.2122 8.68165C78.2122 8.98571 78.3642 9.20928 78.6682 9.35236C78.9723 9.48651 79.5446 9.64748 80.3853 9.83528C80.9129 9.96048 81.3466 10.0857 81.6865 10.2109C82.0263 10.3271 82.3706 10.497 82.7194 10.7206C83.0771 10.9442 83.3409 11.2348 83.5108 11.5925C83.6897 11.9413 83.7791 12.3616 83.7791 12.8535C83.7791 13.8283 83.408 14.5929 82.6657 15.1473C81.9324 15.7018 80.9934 15.979 79.8487 15.979ZM88.0217 15.9656C86.9306 15.9656 86.0498 15.6213 85.3791 14.9327C84.7083 14.2441 84.373 13.3766 84.373 12.3303C84.373 11.284 84.7039 10.4166 85.3656 9.72796C86.0274 9.03936 86.8949 8.69506 87.968 8.69506C88.8802 8.69506 89.6269 8.93652 90.2082 9.41944C90.7895 9.90235 91.1293 10.5373 91.2277 11.3243H89.1216C88.9696 10.6446 88.594 10.3048 87.9948 10.3048C87.5298 10.3048 87.1766 10.4836 86.9351 10.8413C86.7026 11.1991 86.5863 11.6954 86.5863 12.3303C86.5863 12.9563 86.7071 13.4482 86.9485 13.8059C87.19 14.1547 87.5388 14.3291 87.9948 14.3291C88.6924 14.3291 89.0903 13.9356 89.1887 13.1486H91.2813C91.2545 13.9624 90.9415 14.6376 90.3423 15.1742C89.7521 15.7018 88.9786 15.9656 88.0217 15.9656ZM94.1347 15.9254C93.4282 15.9254 92.8603 15.742 92.4311 15.3754C92.0018 15.0087 91.7872 14.4945 91.7872 13.8327C91.7872 13.1352 92.0197 12.6299 92.4847 12.3169C92.9498 11.995 93.5937 11.7803 94.4164 11.673C95.0871 11.5925 95.5432 11.5031 95.7847 11.4047C96.0351 11.2974 96.1603 11.132 96.1603 10.9084C96.1603 10.4166 95.8473 10.1706 95.2213 10.1706C94.5505 10.1706 94.1794 10.4657 94.1079 11.056H92.0957C92.1226 10.3763 92.3998 9.81292 92.9274 9.36578C93.464 8.91864 94.2241 8.69506 95.2078 8.69506C96.1916 8.69506 96.9338 8.88286 97.4346 9.25846C98.0159 9.67878 98.3065 10.3316 98.3065 11.2169V14.6778C98.3065 15.2233 98.387 15.5498 98.548 15.6571V15.751H96.4285C96.3391 15.6258 96.2631 15.3709 96.2005 14.9864H96.1737C95.7355 15.6124 95.0558 15.9254 94.1347 15.9254ZM94.8322 14.5303C95.2436 14.5303 95.5745 14.4185 95.8249 14.1949C96.0842 13.9624 96.2139 13.6628 96.2139 13.2962V12.4779C95.9993 12.5852 95.6237 12.7059 95.0871 12.8401C94.6489 12.9384 94.3404 13.0547 94.1615 13.1888C93.9827 13.323 93.8932 13.5153 93.8932 13.7657C93.8932 14.2754 94.2062 14.5303 94.8322 14.5303ZM99.3665 15.751V8.88286H101.473V9.82186H101.513C102.04 9.06172 102.747 8.68165 103.632 8.68165C104.374 8.68165 104.956 8.92311 105.376 9.40602C105.805 9.87999 106.02 10.506 106.02 11.284V15.751H103.833V11.7267C103.833 11.3511 103.74 11.056 103.552 10.8413C103.373 10.6178 103.109 10.506 102.76 10.506C102.403 10.506 102.112 10.6401 101.888 10.9084C101.665 11.1767 101.553 11.5255 101.553 11.9547V15.751H99.3665Z" fill=${
      vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.Dark
        ? "white"
        : "black"
    } />
    <defs>
    <linearGradient id="paint0_linear_4644_7099" x1="7.30471" y1="5.54364" x2="22.1163" y2="18.9579" gradientUnits="userSpaceOnUse">
    <stop stop-color="#52FF00"/>
    <stop offset="1" stop-color="#00EEFD"/>
    </linearGradient>
    </defs>
    </svg>`;

    this.onDidReceiveMessage = this.onDidReceiveMessage.bind(this);

    this.fileSystemWatcher = vscode.workspace.createFileSystemWatcher(
      "**/*", // Watch all files
      false, // Do not ignore creation
      false, // Do not ignore modification
      false // Do not ignore deletion
    );

    this.fileSystemWatcher.onDidCreate((uri) =>
      this.handleFileSystemChange("create", uri)
    );
    this.fileSystemWatcher.onDidChange((uri) =>
      this.handleFileSystemChange("change", uri)
    );
    this.fileSystemWatcher.onDidDelete((uri) =>
      this.handleFileSystemChange("delete", uri)
    );

    context.subscriptions.push(
      vscode.workspace.onDidRenameFiles((event) => {
        event.files.forEach((file) => {
          this.handleFileSystemChange("rename", file.oldUri, file.newUri);
        });
      })
    );

    // Add the watcher to extension subscriptions to ensure proper cleanup
    context.subscriptions.push(this.fileSystemWatcher);
  }

  setViewType(view) {
    this.viewType = view || "initial";
    this.refresh();
  }

  setLogo() {
    const theme = vscode.window.activeColorTheme;
    this.logoSvg = `<svg width="112" height="25" viewBox="0 0 112 25" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6.49737 5.29523V9.64245H8.23626V6.16467H11.714V4.42578H7.36682C7.13623 4.42578 6.91508 4.51738 6.75203 4.68044C6.58898 4.84349 6.49737 5.06463 6.49737 5.29523V5.29523ZM22.1474 9.64245V5.29523C22.1474 5.06463 22.0558 4.84349 21.8927 4.68044C21.7297 4.51738 21.5085 4.42578 21.2779 4.42578H16.9307V6.16467H20.4085V9.64245H22.1474ZM20.4085 18.3369H16.9307V20.0758H21.2779C21.5085 20.0758 21.7297 19.9842 21.8927 19.8211C22.0558 19.6581 22.1474 19.4369 22.1474 19.2063V14.8591H20.4085V18.3369ZM11.714 20.0758V18.3369H8.23626V14.8591H6.49737V19.2063C6.49737 19.4369 6.58898 19.6581 6.75203 19.8211C6.91508 19.9842 7.13623 20.0758 7.36682 20.0758H11.714ZM5.62793 11.3813H23.0168V13.1202H5.62793V11.3813Z" fill="url(#paint0_linear_4644_7099)"/>
    <path d="M33.6454 15.979C32.3487 15.979 31.3158 15.7018 30.5467 15.1473C29.7866 14.5839 29.3931 13.7791 29.3663 12.7328H31.754C31.8524 13.6449 32.4784 14.101 33.632 14.101C34.0613 14.101 34.4234 14.0205 34.7186 13.8596C35.0226 13.6896 35.1746 13.4348 35.1746 13.0949C35.1746 12.8624 35.0807 12.6702 34.8929 12.5181C34.7051 12.3572 34.5129 12.2454 34.3161 12.1828C34.1283 12.1202 33.7661 12.0218 33.2296 11.8877C33.2027 11.8787 33.1849 11.8742 33.1759 11.8742C33.167 11.8653 33.1536 11.8608 33.1357 11.8608C33.1178 11.8519 33.0999 11.8474 33.082 11.8474C32.6706 11.749 32.3308 11.6641 32.0625 11.5925C31.8032 11.5121 31.5036 11.3958 31.1638 11.2438C30.8329 11.0828 30.5691 10.9084 30.3723 10.7206C30.1756 10.5328 30.0057 10.2869 29.8626 9.98284C29.7284 9.66984 29.6614 9.32106 29.6614 8.93652C29.6614 7.95281 30.0101 7.21502 30.7077 6.72316C31.4142 6.23131 32.3353 5.98538 33.471 5.98538C34.5621 5.98538 35.4519 6.23578 36.1405 6.73658C36.838 7.23738 37.2091 7.97069 37.2539 8.93652H34.9332C34.8885 8.56986 34.732 8.28816 34.4637 8.09142C34.1954 7.88574 33.8377 7.78289 33.3905 7.78289C32.9792 7.78289 32.6438 7.86785 32.3845 8.03776C32.1341 8.19874 32.0089 8.41336 32.0089 8.68165C32.0089 8.98571 32.1609 9.20928 32.465 9.35236C32.769 9.48651 33.3414 9.64748 34.182 9.83528C34.7096 9.96048 35.1433 10.0857 35.4832 10.2109C35.823 10.3271 36.1673 10.497 36.5161 10.7206C36.8738 10.9442 37.1376 11.2348 37.3075 11.5925C37.4864 11.9413 37.5758 12.3616 37.5758 12.8535C37.5758 13.8283 37.2047 14.5929 36.4624 15.1473C35.7291 15.7018 34.7901 15.979 33.6454 15.979ZM40.7586 13.8461C41.009 14.2217 41.3668 14.4095 41.8318 14.4095C42.2968 14.4095 42.6545 14.2217 42.9049 13.8461C43.1643 13.4705 43.2939 12.9653 43.2939 12.3303C43.2939 11.6954 43.1643 11.1901 42.9049 10.8145C42.6545 10.43 42.2968 10.2377 41.8318 10.2377C41.3668 10.2377 41.009 10.4255 40.7586 10.8011C40.5082 11.1767 40.383 11.6864 40.383 12.3303C40.383 12.9653 40.5082 13.4705 40.7586 13.8461ZM44.4878 14.9327C43.8171 15.6213 42.9362 15.9656 41.8452 15.9656C40.7542 15.9656 39.8688 15.6213 39.1892 14.9327C38.5095 14.2441 38.1697 13.3766 38.1697 12.3303C38.1697 11.284 38.5095 10.4166 39.1892 9.72796C39.8688 9.03936 40.7542 8.69506 41.8452 8.69506C42.9362 8.69506 43.8171 9.03936 44.4878 9.72796C45.1675 10.4166 45.5073 11.284 45.5073 12.3303C45.5073 13.3766 45.1675 14.2441 44.4878 14.9327ZM46.2599 15.751V6.15976H48.4732V15.751H46.2599ZM49.5345 15.751V8.88286H51.721V15.751H49.5345ZM49.5345 7.93045V6.15976H51.721V7.93045H49.5345ZM55.4665 15.9656C54.5722 15.9656 53.8478 15.6392 53.2933 14.9864C52.7389 14.3335 52.4617 13.4437 52.4617 12.3169C52.4617 11.2438 52.7389 10.3718 53.2933 9.70113C53.8567 9.02148 54.5811 8.68165 55.4665 8.68165C56.2892 8.68165 56.9286 9.00806 57.3847 9.66089H57.4249V6.15976H59.6115V15.751H57.5188V14.8254H57.492C57.0449 15.5855 56.3697 15.9656 55.4665 15.9656ZM56.0299 14.2352C56.477 14.2352 56.8302 14.0608 57.0896 13.712C57.3489 13.3543 57.4786 12.8893 57.4786 12.3169C57.4786 11.7177 57.3579 11.2393 57.1164 10.8816C56.875 10.5149 56.5217 10.3316 56.0567 10.3316C55.6274 10.3316 55.2876 10.5105 55.0372 10.8682C54.7957 11.2259 54.675 11.6999 54.675 12.2901C54.675 12.8893 54.7957 13.3632 55.0372 13.712C55.2787 14.0608 55.6095 14.2352 56.0299 14.2352ZM60.6563 15.751V8.88286H62.8429V15.751H60.6563ZM60.6563 7.93045V6.15976H62.8429V7.93045H60.6563ZM66.6151 15.8315C65.9176 15.8315 65.3765 15.6928 64.992 15.4156C64.6164 15.1294 64.4286 14.6376 64.4286 13.94V10.2511H63.5164V8.88286H64.4286V6.70975H66.5614V8.88286H67.809V10.2511H66.5614V13.4705C66.5614 13.7209 66.624 13.8953 66.7492 13.9937C66.8834 14.0921 67.0757 14.1413 67.3261 14.1413C67.3976 14.1413 67.4915 14.1413 67.6078 14.1413C67.724 14.1323 67.7911 14.1278 67.809 14.1278V15.7241C67.5586 15.7957 67.1606 15.8315 66.6151 15.8315ZM69.0194 18.018V16.3144H69.7706C70.3698 16.3144 70.6694 16.0729 70.6694 15.59C70.6694 15.3575 70.5307 14.8835 70.2535 14.1681L68.228 8.88286H70.5352L71.4608 11.8072L71.8901 13.3901H71.9169C72.0421 12.7819 72.1762 12.2543 72.3193 11.8072L73.2181 8.88286H75.4046L73.0303 15.8449C72.753 16.6497 72.4222 17.2131 72.0376 17.5351C71.662 17.857 71.1299 18.018 70.4413 18.018H69.0194ZM79.8487 15.979C78.552 15.979 77.5191 15.7018 76.75 15.1473C75.9899 14.5839 75.5964 13.7791 75.5695 12.7328H77.9573C78.0557 13.6449 78.6817 14.101 79.8353 14.101C80.2645 14.101 80.6267 14.0205 80.9218 13.8596C81.2259 13.6896 81.3779 13.4348 81.3779 13.0949C81.3779 12.8624 81.284 12.6702 81.0962 12.5181C80.9084 12.3572 80.7162 12.2454 80.5194 12.1828C80.3316 12.1202 79.9694 12.0218 79.4329 11.8877C79.406 11.8787 79.3881 11.8742 79.3792 11.8742C79.3703 11.8653 79.3568 11.8608 79.339 11.8608C79.3211 11.8519 79.3032 11.8474 79.2853 11.8474C78.8739 11.749 78.5341 11.6641 78.2658 11.5925C78.0065 11.5121 77.7069 11.3958 77.3671 11.2438C77.0362 11.0828 76.7724 10.9084 76.5756 10.7206C76.3789 10.5328 76.209 10.2869 76.0659 9.98284C75.9317 9.66984 75.8647 9.32106 75.8647 8.93652C75.8647 7.95281 76.2134 7.21502 76.911 6.72316C77.6175 6.23131 78.5386 5.98538 79.6743 5.98538C80.7653 5.98538 81.6552 6.23578 82.3438 6.73658C83.0413 7.23738 83.4124 7.97069 83.4571 8.93652H81.1365C81.0918 8.56986 80.9353 8.28816 80.667 8.09142C80.3987 7.88574 80.041 7.78289 79.5938 7.78289C79.1825 7.78289 78.8471 7.86785 78.5878 8.03776C78.3374 8.19874 78.2122 8.41336 78.2122 8.68165C78.2122 8.98571 78.3642 9.20928 78.6682 9.35236C78.9723 9.48651 79.5446 9.64748 80.3853 9.83528C80.9129 9.96048 81.3466 10.0857 81.6865 10.2109C82.0263 10.3271 82.3706 10.497 82.7194 10.7206C83.0771 10.9442 83.3409 11.2348 83.5108 11.5925C83.6897 11.9413 83.7791 12.3616 83.7791 12.8535C83.7791 13.8283 83.408 14.5929 82.6657 15.1473C81.9324 15.7018 80.9934 15.979 79.8487 15.979ZM88.0217 15.9656C86.9306 15.9656 86.0498 15.6213 85.3791 14.9327C84.7083 14.2441 84.373 13.3766 84.373 12.3303C84.373 11.284 84.7039 10.4166 85.3656 9.72796C86.0274 9.03936 86.8949 8.69506 87.968 8.69506C88.8802 8.69506 89.6269 8.93652 90.2082 9.41944C90.7895 9.90235 91.1293 10.5373 91.2277 11.3243H89.1216C88.9696 10.6446 88.594 10.3048 87.9948 10.3048C87.5298 10.3048 87.1766 10.4836 86.9351 10.8413C86.7026 11.1991 86.5863 11.6954 86.5863 12.3303C86.5863 12.9563 86.7071 13.4482 86.9485 13.8059C87.19 14.1547 87.5388 14.3291 87.9948 14.3291C88.6924 14.3291 89.0903 13.9356 89.1887 13.1486H91.2813C91.2545 13.9624 90.9415 14.6376 90.3423 15.1742C89.7521 15.7018 88.9786 15.9656 88.0217 15.9656ZM94.1347 15.9254C93.4282 15.9254 92.8603 15.742 92.4311 15.3754C92.0018 15.0087 91.7872 14.4945 91.7872 13.8327C91.7872 13.1352 92.0197 12.6299 92.4847 12.3169C92.9498 11.995 93.5937 11.7803 94.4164 11.673C95.0871 11.5925 95.5432 11.5031 95.7847 11.4047C96.0351 11.2974 96.1603 11.132 96.1603 10.9084C96.1603 10.4166 95.8473 10.1706 95.2213 10.1706C94.5505 10.1706 94.1794 10.4657 94.1079 11.056H92.0957C92.1226 10.3763 92.3998 9.81292 92.9274 9.36578C93.464 8.91864 94.2241 8.69506 95.2078 8.69506C96.1916 8.69506 96.9338 8.88286 97.4346 9.25846C98.0159 9.67878 98.3065 10.3316 98.3065 11.2169V14.6778C98.3065 15.2233 98.387 15.5498 98.548 15.6571V15.751H96.4285C96.3391 15.6258 96.2631 15.3709 96.2005 14.9864H96.1737C95.7355 15.6124 95.0558 15.9254 94.1347 15.9254ZM94.8322 14.5303C95.2436 14.5303 95.5745 14.4185 95.8249 14.1949C96.0842 13.9624 96.2139 13.6628 96.2139 13.2962V12.4779C95.9993 12.5852 95.6237 12.7059 95.0871 12.8401C94.6489 12.9384 94.3404 13.0547 94.1615 13.1888C93.9827 13.323 93.8932 13.5153 93.8932 13.7657C93.8932 14.2754 94.2062 14.5303 94.8322 14.5303ZM99.3665 15.751V8.88286H101.473V9.82186H101.513C102.04 9.06172 102.747 8.68165 103.632 8.68165C104.374 8.68165 104.956 8.92311 105.376 9.40602C105.805 9.87999 106.02 10.506 106.02 11.284V15.751H103.833V11.7267C103.833 11.3511 103.74 11.056 103.552 10.8413C103.373 10.6178 103.109 10.506 102.76 10.506C102.403 10.506 102.112 10.6401 101.888 10.9084C101.665 11.1767 101.553 11.5255 101.553 11.9547V15.751H99.3665Z" fill=${
      theme.kind === vscode.ColorThemeKind.Dark ? "white" : "black"
    } />
    <defs>
    <linearGradient id="paint0_linear_4644_7099" x1="7.30471" y1="5.54364" x2="22.1163" y2="18.9579" gradientUnits="userSpaceOnUse">
    <stop stop-color="#52FF00"/>
    <stop offset="1" stop-color="#00EEFD"/>
    </linearGradient>
    </defs>
    </svg>`;
    this.refresh();
  }

  setUser(user) {
    this.userDetails = user || null;
    this.refresh();
  }

  setScanStatus(status) {
    if (status === "initial") {
      this.scanDisabled = false;
      this.scanButtonContent = "";
    } else {
      this.scanButtonContent = '<div class="loader"></div>';
    }
    this.refresh();
  }

  async loadWorkspaceFiles() {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      this.fileTree = [];
      return;
    }

    const rootPath = workspaceFolders[0].uri.fsPath;
    // Build the root of the file tree
    this.fileTree = await this.buildFileTree(rootPath);
    this.refresh();
  }

  async handleFileSystemChange(type, oldUri, newUri = null) {
    const oldPath = oldUri.fsPath;
    const newPath = newUri ? newUri.fsPath : null;

    try {
      if (vscode.workspace.workspaceFolders) {
        const rootPath = vscode.workspace.workspaceFolders[0].uri.fsPath;
        await this.rebuildFileTree(rootPath);
      }

      switch (type) {
        case "delete":
          this.removeDeletedPathFromSelected(oldPath);
          break;
        case "rename":
          this.handleRenamedPath(oldPath, newPath);
          break;
      }

      this.refresh();
    } catch (error) {
      console.error("Error handling file system change:", error);
    }
  }

  async rebuildFileTree(rootPath) {
    try {
      this.fileTree = await this.buildFileTree(rootPath);
    } catch (error) {
      console.error("Error rebuilding file tree:", error);
      this.fileTree = [];
    }
  }

  removeDeletedPathFromSelected(deletedPath) {
    const exactIndex = this.selectedPaths.indexOf(deletedPath);
    if (exactIndex !== -1) {
      this.selectedPaths.splice(exactIndex, 1);
    }

    this.selectedPaths = this.selectedPaths.filter(
      (selectedPath) => !selectedPath.startsWith(deletedPath + path.sep)
    );
  }

  handleRenamedPath(oldPath, newPath) {
    // Update selected paths for exact match
    const exactIndex = this.selectedPaths.indexOf(oldPath);
    if (exactIndex !== -1) {
      this.selectedPaths[exactIndex] = newPath;
    }

    // Update nested selected paths
    this.selectedPaths = this.selectedPaths.map((selectedPath) =>
      selectedPath.startsWith(oldPath + path.sep)
        ? selectedPath.replace(oldPath, newPath)
        : selectedPath
    );
  }

  async buildFileTree(dirPath, depth = 0) {
    try {
      const uri = vscode.Uri.file(dirPath);
      const entries = await vscode.workspace.fs.readDirectory(uri);
      const maxInitialDepth = 3;

      const items = [];

      // Sort entries to put folders first
      const sortedEntries = [...entries].sort((a, b) => {
        const aIsDir = a[1] === vscode.FileType.Directory;
        const bIsDir = b[1] === vscode.FileType.Directory;
        if (aIsDir && !bIsDir) return -1;
        if (!aIsDir && bIsDir) return 1;
        return a[0].localeCompare(b[0]);
      });

      for (const [name, type] of sortedEntries) {
        const isDirectory = type === vscode.FileType.Directory;
        const entryPath = vscode.Uri.joinPath(uri, name).fsPath;

        const item = {
          name,
          path: entryPath,
          isDirectory,
          expanded: false,
          children: [],
        };

        if (isDirectory && depth < maxInitialDepth) {
          try {
            item.children = await this.buildFileTree(entryPath, depth + 1);
          } catch (childError) {
            console.error(
              `Error reading children of ${entryPath}:`,
              childError
            );
          }
        }

        items.push(item);
      }

      return items;
    } catch (error) {
      console.error("Error reading directory:", error);
      return [];
    }
  }

  resolveWebviewView(webviewView) {
    this.panel = webviewView;
    if (webviewView) {
      webviewView.webview.options = {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.context.extensionUri, "media"),
        ],
      };

      this.loadWorkspaceFiles();
      this.updateWebviewContent();

      // Attach the onDidReceiveMessage event listener
      webviewView.webview.onDidReceiveMessage(
        this.onDidReceiveMessage,
        undefined,
        this.context.subscriptions
      );
    }
  }

  async onDidReceiveMessage(message) {
    if (message.command === "solidityscan.connect") {
      this.openSolidityScanLogin();
    } else if (message.command === "solidityscan.runWorkspaceScan") {
      this.fileTreeOpend = false;
      if (this.selectedPaths.length > 0) {
        vscode.commands.executeCommand(
          "solidityscan.runWorkspaceScan",
          this.selectedPaths
        );
      } else {
        vscode.commands.executeCommand("solidityscan.runWorkspaceScan");
      }
      this.scanDisabled = true;
    } else if (message.command === "solidityscan.signInAgain") {
      this.setViewType("initial");
      this.setScanStatus(
        this.selectedPaths.length > 0
          ? "Start Scanning"
          : "Scan Entire Workspace"
      );
      vscode.commands.executeCommand(
        "solidityscan.setContextAndUpdateState",
        "solidityscan:signinStatus",
        "signedOut"
      );
    } else if (message.command === "solidityscan.userLogin") {
      await this.context.secrets.store(
        "solidityscan.apiToken",
        message.accessKey
      );
      vscode.commands.executeCommand(
        "solidityscan.setContextAndUpdateState",
        "solidityscan:signinStatus",
        "getLoggedInUser"
      );
    } else if (message.command === "solidityscan.togglePathSelection") {
      this.fileTreeScrollTop = message.scrollPosition;
      this.togglePathSelection(message.path);
    } else if (message.command === "solidityscan.toggleDirectoryExpansion") {
      this.fileTreeScrollTop = message.scrollPosition;
      await this.toggleDirectoryExpansion(message.path);
    } else if (message.command === "solidityscan.toggleTree") {
      this.fileTreeOpend = !this.fileTreeOpend;
      this.fileTreeScrollTop = message.scrollPosition;
    }
  }

  async toggleDirectoryExpansion(path) {
    const findAndToggleExpansion = async (items) => {
      for (const item of items) {
        // Exact path match or nested path match
        if (
          (item.path === path || path.startsWith(item.path + path.sep)) &&
          item.isDirectory
        ) {
          // If not expanded, load children
          if (!item.expanded) {
            if (!item.children || item.children.length === 0) {
              try {
                item.children = await this.buildFileTree(item.path, 1);
              } catch (error) {
                console.error(
                  `Error loading children for ${item.path}:`,
                  error
                );
                item.children = [];
              }
            }
            item.expanded = true;
          } else {
            item.expanded = false;
          }
          return true;
        }

        // Recursively search in children if they exist
        if (item.children && item.children.length > 0) {
          const found = await findAndToggleExpansion(item.children);
          if (found) return true;
        }
      }
      return false;
    };

    try {
      await findAndToggleExpansion(this.fileTree);
      this.refresh();
    } catch (error) {
      console.error("Error in toggleDirectoryExpansion:", error);
    }
  }

  togglePathSelection(path) {
    const findAndToggleSelection = (items, targetPath) => {
      for (const item of items) {
        if (item.path === targetPath) {
          // Toggle current item's selection
          const index = this.selectedPaths.indexOf(item.path);
          if (index === -1) {
            this.selectedPaths.push(item.path);

            // If it's a directory, select all children recursively
            if (item.isDirectory && item.children) {
              this.selectAllDescendants(item.children);
            }
          } else {
            this.selectedPaths.splice(index, 1);

            // If it's a directory, deselect all children
            if (item.isDirectory && item.children) {
              this.deselectAllDescendants(item.children);
            }
          }

          // After selecting/deselecting the item, update parent selection state
          this.updateParentSelectionState(this.fileTree, item.path);
          return true;
        }

        // Recursively search in children
        if (item.children && item.children.length > 0) {
          const found = findAndToggleSelection(item.children, targetPath);
          if (found) return true;
        }
      }
      return false;
    };

    findAndToggleSelection(this.fileTree, path);
    this.refresh();
  }

  // Helper method to select all descendants of a directory
  selectAllDescendants(items) {
    for (const item of items) {
      if (!this.selectedPaths.includes(item.path)) {
        this.selectedPaths.push(item.path);
      }

      if (item.isDirectory && item.children) {
        this.selectAllDescendants(item.children);
      }
    }
  }

  // Helper method to deselect all descendants of a directory
  deselectAllDescendants(items) {
    for (const item of items) {
      const index = this.selectedPaths.indexOf(item.path);
      if (index !== -1) {
        this.selectedPaths.splice(index, 1);
      }

      if (item.isDirectory && item.children) {
        this.deselectAllDescendants(item.children);
      }
    }
  }

  // Update parent's selection state based on children
  updateParentSelectionState(items, childPath) {
    for (const item of items) {
      if (item.isDirectory && item.children) {
        // Find the parent of the changed child
        const childFound = this.findChildInTree(item.children, childPath);

        if (childFound) {
          // Check selection state of children
          const allSelected = this.areAllChildrenSelected(item.children);
          const someSelected = this.areSomeChildrenSelected(item.children);

          // Update parent's selection accordingly
          const parentIndex = this.selectedPaths.indexOf(item.path);
          if (allSelected) {
            if (parentIndex === -1) {
              this.selectedPaths.push(item.path);
            }
          } else {
            if (parentIndex !== -1) {
              this.selectedPaths.splice(parentIndex, 1);
            }
          }

          return true;
        }

        // Recursively check deeper levels
        const parentFound = this.updateParentSelectionState(
          item.children,
          childPath
        );
        if (parentFound) return true;
      }
    }
    return false;
  }

  // Check if all children are selected
  areAllChildrenSelected(items) {
    return items.every(
      (item) =>
        this.selectedPaths.includes(item.path) ||
        (item.isDirectory && this.areAllChildrenSelected(item.children || []))
    );
  }

  // Check if some (but not all) children are selected
  areSomeChildrenSelected(items) {
    return items.some(
      (item) =>
        this.selectedPaths.includes(item.path) ||
        (item.isDirectory && this.areSomeChildrenSelected(item.children || []))
    );
  }

  // Find a child in the tree
  findChildInTree(items, childPath) {
    for (const item of items) {
      if (item.path === childPath) return true;
      if (item.children && this.findChildInTree(item.children, childPath))
        return true;
    }
    return false;
  }

  countSelectedFiles(items = this.fileTree) {
    let count = 0;
    for (const item of items) {
      if (!item.isDirectory && this.selectedPaths.includes(item.path)) {
        count++;
      }

      if (item.isDirectory && item.children) {
        count += this.countSelectedFiles(item.children);
      }
    }
    return count;
  }

  renderFileTree(items) {
    const selectedFileCount = this.countSelectedFiles(items);
    return `
      <div class="file-tree-overlay ${this.fileTreeOpend ? "open" : ""}">
        <div class="file-tree-header" onclick="toggleFileTreeOverlay()">
          <span>${
            selectedFileCount > 0
              ? `${selectedFileCount} file${
                  selectedFileCount !== 1 ? "s" : ""
                } selected`
              : "Select files to scan"
          }</span>
          <span class="dropdown-icon">▼</span>
        </div>
        <div class="file-tree-content">
          ${this.renderFileItems(items)}
        </div>
      </div>
    `;
  }

  renderFileItems(items, level = 0) {
    if (!items || items.length === 0) {
      return "";
    }

    return items
      .map((item) => {
        const indent = "  ".repeat(level);
        const paddingLeft = level * 12;
        const isChecked = this.selectedPaths.includes(item.path);
        const hasChildren =
          item.isDirectory && item.children && item.children.length > 0;
        const isExpanded = item.expanded;

        // Determine checkbox state based on children selection
        let checkboxState = "unchecked";
        if (isChecked) {
          checkboxState = "checked";
        } else if (this.areSomeChildrenSelected(item.children || [])) {
          checkboxState = "indeterminate";
        }

        let html = `
        <div class="file-item" style="padding-left: ${paddingLeft}px;">
          <label class="checkbox-container">
            <input type="checkbox" 
              ${checkboxState === "checked" ? "checked" : ""}
              ${
                checkboxState === "indeterminate"
                  ? 'data-indeterminate="true"'
                  : ""
              }
              onchange="toggleSelection('${item.path.replace(/\\/g, "\\\\")}')">
            <span class="checkbox-checkmark"></span>
          </label>
          
          ${
            hasChildren
              ? `
                <div class="folder-toggle" onclick="toggleDirectory('${item.path.replace(
                  /\\/g,
                  "\\\\"
                )}', ${item.isDirectory}, event)">
                  <span class="expand-icon">${isExpanded ? "▼" : "▶"}</span>
                </div>
              `
              : ""
          }
          
          <div class="file-info" style="padding-left: ${5}px;">
            <span class="file-icon">
              ${item.isDirectory ? (isExpanded ? "📂" : "📁") : "📄"}
            </span>
            <span class="file-name" style="padding-left: ${4}px;">${
          item.name
        }</span>
          </div>
        </div>
      `;

        if (item.isDirectory && item.expanded && item.children) {
          html += this.renderFileItems(item.children, level + 1);
        }

        return html;
      })
      .join("");
  }

  async openSolidityScanLogin() {
    console.log("Opening SolidityScan login...");
    const request_token = uuid();
    const machine_id = vscode.env.machineId;
    const apiConfig = {
      params: {
        machine_id: machine_id,
        token: request_token,
        provider: "vscode",
      },
      headers: {
        "Content-Type": "application/json",
      },
    }
  
    if(this.config.CFAccessClientSecret && this.config.CFAccessClientId){
      apiConfig.headers["CF-Access-Client-Secret"] = this.config.CFAccessClientSecret;
      apiConfig.headers["CF-Access-Client-Id"] = this.config.CFAccessClientId;
    }

    try {
      const response = await axios.get(
        `${this.config.apiPath}api-get-signin-token/`,
        apiConfig
      );
      if (response && response.data && response.data.status === "success") {
        await vscode.env.openExternal(
          vscode.Uri.parse(
            `${this.config.navLink}/signin?provider=${getEditorProvider()}&machine_id=${machine_id}&request_token=${request_token}`
          )
        );
        this.setViewType("signingIn");
        await this.context.secrets.store(
          "solidityscan.signin_jwt",
          response.data.signin_jwt
        );
        vscode.commands.executeCommand(
          "solidityscan.setContextAndUpdateState",
          "solidityscan:signinStatus",
          "signingIn"
        );
      }
    } catch (error) {
      console.error("Error:", error);
    }
  }

  getWebviewContent() {
    switch (this.viewType) {
      case "initial":
        return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>SolidityScan</title>
            <style>
            section {
                  width: 100%
                  align-items: center;
                  justify-content: center;
                }
                svg {
                  margin-top: 5px;
                  margin-left: -5px;
                }
                button {
                    background: linear-gradient(129.18deg, #52FF00 8.52%, #00EEFD 93.94%);
                    color: black;
                    border: none;
                    padding: 10px 20px;
                    font-size: 15px;
                    font-weight: 700;
                    cursor: pointer;
                    border-radius: 4px;
                    margin-top: 15px;
                    width: 100%;
                    max-width: 500px;
                }
                h4 {
                  margin-top: 5px;
                  margin-bottom: 0px;
                }
                p {
                  margin-top: 4px;
                  margin-bottom: 0px;
                  font-weight: 400;
                  font-size: 12px;
                }
            </style>
            <script>
                const vscode = acquireVsCodeApi();
                function connectSolidityScan() {
                    vscode.postMessage({
                        command: 'solidityscan.connect'
                    });
                }
            </script>
        </head>
        <body>
            <section>
              ${this.logoSvg}
              <h4>Sign in to initiate a Scan</h4>
              <p>Sign in to SolidityScan to scan your contract Now!</p>
              <div>
                  <button onclick="connectSolidityScan()">Sign in to SolidityScan</button>
              </div>
            </section>
        </body>
        </html>
            `;
      case "signingIn":
        return `<!DOCTYPE html>
                  <html lang="en">
                  <head>
                      <meta charset="UTF-8">
                      <meta name="viewport" content="width=device-width, initial-scale=1.0">
                      <title>SolidityScan</title>
                      <style>
                          section {
                              width: 100%;
                          }
                          svg {
                              margin-top: 5px;
                              margin-left: -5px;
                          }
                          h4 {
                              margin-top: 15px;
                              margin-bottom: 10px;
                          }
                          #signing-in-message {
                              margin-top: 20px;
                          }
                          .link {
                              color: #52FF00;
                              cursor: pointer;
                          }
                          button {
                                background: linear-gradient(129.18deg, #52FF00 8.52%, #00EEFD 93.94%);
                                color: black;
                                border: none;
                                padding: 10px 20px;
                                font-size: 15px;
                                font-weight: 700;
                                cursor: pointer;
                                border-radius: 4px;
                                width: 100%;
                                height: 40px;
                                max-width: 500px;
                                margin-top: 15px;
                                position: relative;
                          }
                          input {
                              width: 100%;
                              height: 24px;
                              max-width: 500px;
                              margin-top: 15px;
                              padding: 5px;
                              font-size: 14px;
                              border-radius: 4px;
                              background-color: var(--vscode-input-background);
                              color: var(--vscode-input-foreground);
                              border: 1px solid var(--vscode-input-border);
                          }
                          input::placeholder {
                              color: var(--vscode-input-placeholderForeground);
                          }
                      </style>
                  </head>
                  <body>
                      <section id="signin-wait">
                          <h4>Sign in to initiate a Scan</h4>
                          <p>Once signed in,<br/> please enter the access key to run a scan.</p>
                          <input id="access-key" type="text" placeholder="Enter your access key" />
                          <button id="login-button" onclick="fetchUser()">
                            Sign In
                          </button>
                          <p class="link" onclick="signInAgain()">← Re-login</p>
                      </section>

                      <script>
                          const vscode = acquireVsCodeApi();

                          function fetchUser() {
                              const accessKey = document.getElementById('access-key').value;
                              vscode.postMessage({
                                  command: 'solidityscan.userLogin',
                                  accessKey: accessKey
                              });
                          }

                          function signInAgain() {
                              vscode.postMessage({
                                  command: 'solidityscan.signInAgain'
                              });
                          }

                      </script>
                  </body>
                  </html>
               `;
      case "signedIn":
        return `
        <!DOCTYPE html>
        <html lang="en">

        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>SolidityScan</title>
            <style>
                section {
                    width: 100%;
                    align-items: flex-start;
                    justify-content: center;
                }

                svg {
                    margin-top: 5px;
                    margin-left: -5px;
                }

                button {
                    background: linear-gradient(129.18deg, #52FF00 8.52%, #00EEFD 93.94%);
                    color: black;
                    border: none;
                    padding: 10px 20px;
                    font-size: 15px;
                    font-weight: 700;
                    cursor: pointer;
                    border-radius: 4px;
                    width: 100%;
                    height: 40px;
                    max-width: 500px;
                    margin-top: 15px;
                    position: relative;
                }

                a {
                    margin-left: auto;
                    margin-right: auto;
                }

                .loader {
                    width: 20px;
                    height: 20px;
                    border-radius: 50%;
                    display: inline-block;
                    border-top: 2px solid #3300FF;
                    border-right: 2px solid transparent;
                    animation: rotation 1s linear infinite;
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                }

                @keyframes rotation {
                    0% {
                        transform: translate(-50%, -50%) rotate(0deg);
                    }

                    100% {
                        transform: translate(-50%, -50%) rotate(360deg);
                    }
                }

                h4 {
                    margin-top: 15px;
                    margin-bottom: 0px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }

                p {
                    margin-top: 5px;
                    margin-bottom: 5px;
                }

                .label-text {
                    opacity: 0.7;
                    font-size: 12px;
                    margin-top: 8px;
                    margin-bottom: 3px;
                }

                .file-tree-overlay {
                    width: 100%;
                    max-width: 500px;
                    border: 1px solid var(--vscode-input-border);
                    border-radius: 4px;
                    position: relative;
                    margin-top: 10px;
                }

                .file-tree-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 8px;
                    cursor: pointer;
                    background-color: var(--vscode-input-background);
                    border-radius: 4px;
                }

                .dropdown-icon {
                    transition: transform 0.2s;
                }

                .file-tree-content {
                    display: none;
                    position: absolute;
                    top: 100%;
                    left: 0;
                    width: 100%;
                    max-height: 150px;
                    overflow-y: auto;
                    background-color: var(--vscode-input-background);
                    border-top: 1px solid var(--vscode-input-border);
                    z-index: 10;
                    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
                    border-radius: 4px;
                }

                .file-tree-overlay.open .file-tree-content {
                    display: block;
                }

                .file-tree-overlay.open .dropdown-icon {
                    transform: rotate(180deg);
                }

                .file-item {
                    display: flex;
                    align-items: center;
                    position: relative;
                }

                .folder-toggle {
                    cursor: pointer;
                    width: 15px;
                    text-align: center;
                }

                .expand-icon {
                    display: inline-block;
                    transition: transform 0.2s;
                }
                .file-info {
                  display: flex;
                  align-items: center;
                  gap: 2px;
                }
            </style>
            <script>
                const vscode = acquireVsCodeApi();

                function toggleFileTreeOverlay() {
                    const fileTreeContent = document.querySelector('.file-tree-content');
                    let currentScrollPosition = 0;
                    if (fileTreeContent) {
                        currentScrollPosition = fileTreeContent.scrollTop;
                    }
                    vscode.postMessage({
                            command: 'solidityscan.toggleTree',
                            scrollPosition: currentScrollPosition
                    });
                    const overlay = document.querySelector('.file-tree-overlay');
                    overlay.classList.toggle('open');
                }

                function startScan() {
                    vscode.postMessage({
                        command: 'solidityscan.runWorkspaceScan'
                    });
                }

                function toggleSelection(path) {
                    const fileTreeContent = document.querySelector('.file-tree-content');
                    let currentScrollPosition = 0;
                    if (fileTreeContent) {
                        currentScrollPosition = fileTreeContent.scrollTop;
                    }
                    vscode.postMessage({
                        command: 'solidityscan.togglePathSelection',
                        path: path,
                        scrollPosition: currentScrollPosition
                    });
                }

                function toggleDirectory(path, isDirectory, event) {
                    event.stopPropagation();
                    event.preventDefault();
                    if (isDirectory) {
                        const fileTreeContent = document.querySelector('.file-tree-content');
                        let currentScrollPosition = 0;
                        if (fileTreeContent) {
                            currentScrollPosition = fileTreeContent.scrollTop;
                        }
                        vscode.postMessage({
                            command: 'solidityscan.toggleDirectoryExpansion',
                            path: path,
                            scrollPosition: currentScrollPosition
                        });
                    }
                }

                // Close overlay when clicking outside
                document.addEventListener('click', function (event) {
                    const overlay = document.querySelector('.file-tree-overlay');
                    const isClickInside = overlay.contains(event.target);

                    if (!isClickInside && overlay.classList.contains('open')) {
                        overlay.classList.remove('open');
                    }
                });
                // Ensure indeterminate checkboxes work correctly
                document.addEventListener('DOMContentLoaded', () => {
                    document.querySelectorAll('input[data-indeterminate="true"]').forEach(checkbox => {
                        checkbox.indeterminate = true;
                    });
                    const fileTreeContent = document.querySelector('.file-tree-content');
                    if (fileTreeContent) {
                      fileTreeContent.scrollTop = ${
                        this.fileTreeScrollTop || 0
                      };
                    }
                });
            </script>
        </head>

        <body>
            <section>
                ${this.logoSvg}
                <h4>Account: ${
                  this.userDetails.org_name || this.userDetails.name
                }</h4>
                <p>Plan: ${this.userPlans[this.userDetails.current_package]}</p>
                <p class="label-text">Select files or folders to scan:</p>
                ${this.renderFileTree(this.fileTree)}
                <div>
                    <button id="start-scan-button" onclick="startScan()" ${
                      this.scanDisabled ? "disabled" : ""
                    }>
                      ${
                        this.scanButtonContent && this.scanButtonContent.length
                          ? this.scanButtonContent
                          : this.selectedPaths && this.selectedPaths.length
                          ? "Start Scanning"
                          : "Scan this Workspace"
                      }
                    </button>
                </div>
            </section>
        </body>

        </html>
        `;
    }
  }

  updateWebviewContent() {
    const content = this.getWebviewContent();
    if (this.panel) this.panel.webview.html = content;
  }

  refresh() {
    this._onDidChangeWebviewView.fire();
    this.updateWebviewContent();
  }

  dispose() {
    if (this.fileSystemWatcher) {
      this.fileSystemWatcher.dispose();
    }
  }
}
